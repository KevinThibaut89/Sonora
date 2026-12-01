//! Sonos AlarmClock service: alarms live on the speakers and ring even when no app runs.

use crate::didl;
use crate::models::Alarm;
use crate::xml;

pub const CHIME_URI: &str = "x-rincon-buzzer:0";

pub fn encode_recurrence(a: &Alarm) -> String {
    if a.once {
        return "ONCE".into();
    }
    let mut d: Vec<u8> = a.days.iter().copied().filter(|d| *d <= 6).collect();
    d.sort_unstable();
    d.dedup();
    match d.as_slice() {
        [] => "ONCE".into(),
        [0, 1, 2, 3, 4, 5, 6] => "DAILY".into(),
        [1, 2, 3, 4, 5] => "WEEKDAYS".into(),
        [0, 6] => "WEEKENDS".into(),
        days => format!("ON_{}", days.iter().map(|d| d.to_string()).collect::<String>()),
    }
}

pub fn decode_recurrence(r: &str) -> (bool, Vec<u8>) {
    match r {
        "ONCE" => (true, vec![]),
        "DAILY" => (false, (0..=6).collect()),
        "WEEKDAYS" => (false, vec![1, 2, 3, 4, 5]),
        "WEEKENDS" => (false, vec![0, 6]),
        other => (false, other.trim_start_matches("ON_").chars().filter_map(|c| c.to_digit(10)).map(|d| d as u8).filter(|d| *d <= 6).collect()),
    }
}

pub fn parse_alarm_list(s: &str) -> Vec<Alarm> {
    let Ok(doc) = xml::parse(s) else { return Vec::new() };
    let mut out: Vec<Alarm> = doc
        .children_named("Alarm")
        .filter_map(|a| {
            let start = a.attr("StartTime")?;
            let mut parts = start.split(':');
            let hour = parts.next()?.parse().ok()?;
            let minute = parts.next()?.parse().ok()?;
            let (once, days) = decode_recurrence(a.attr("Recurrence").unwrap_or("DAILY"));
            let uri = a.attr("ProgramURI").unwrap_or(CHIME_URI).to_string();
            let meta = a.attr("ProgramMetaData").unwrap_or("").to_string();
            let title = if uri.starts_with("x-rincon-buzzer") {
                "Sonos Chime".to_string()
            } else {
                didl::parse_first(&meta).map(|m| m.title).filter(|t| !t.is_empty()).unwrap_or_else(|| "Music".into())
            };
            Some(Alarm {
                id: a.attr("ID")?.to_string(),
                hour,
                minute,
                days,
                once,
                enabled: a.attr("Enabled") == Some("1"),
                room_id: a.attr("RoomUUID").unwrap_or("").to_string(),
                volume: a.attr("Volume").and_then(|v| v.parse().ok()).unwrap_or(20),
                include_grouped_rooms: a.attr("IncludeLinkedZones") == Some("1"),
                shuffle: a.attr("PlayMode").map(|m| m.starts_with("SHUFFLE")).unwrap_or(false),
                duration_mins: a.attr("Duration").and_then(didl::parse_hms).map(|s| s / 60).unwrap_or(60),
                source_title: title,
                program_uri: uri,
                program_metadata: meta,
            })
        })
        .collect();
    out.sort_by_key(|a| (a.hour, a.minute));
    out
}

/// SOAP arguments shared by CreateAlarm and UpdateAlarm.
pub fn alarm_args(a: &Alarm) -> Vec<(&'static str, String)> {
    let uri = if a.program_uri.is_empty() { CHIME_URI.to_string() } else { a.program_uri.clone() };
    let mins = a.duration_mins.clamp(1, 24 * 60);
    vec![
        ("StartLocalTime", format!("{:02}:{:02}:00", a.hour.min(23), a.minute.min(59))),
        ("Duration", format!("{:02}:{:02}:00", mins / 60, mins % 60)),
        ("Recurrence", encode_recurrence(a)),
        ("Enabled", if a.enabled { "1" } else { "0" }.into()),
        ("RoomUUID", a.room_id.clone()),
        ("ProgramURI", uri),
        ("ProgramMetaData", a.program_metadata.clone()),
        ("PlayMode", if a.shuffle { "SHUFFLE_NOREPEAT" } else { "NORMAL" }.into()),
        ("Volume", a.volume.min(100).to_string()),
        ("IncludeLinkedZones", if a.include_grouped_rooms { "1" } else { "0" }.into()),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recurrence_roundtrip() {
        for r in ["ONCE", "DAILY", "WEEKDAYS", "WEEKENDS", "ON_135"] {
            let (once, days) = decode_recurrence(r);
            let a = Alarm {
                id: String::new(), hour: 7, minute: 0, days, once, enabled: true, room_id: "R".into(), volume: 20,
                include_grouped_rooms: false, shuffle: false, duration_mins: 60, source_title: String::new(),
                program_uri: String::new(), program_metadata: String::new(),
            };
            assert_eq!(encode_recurrence(&a), r);
        }
    }

    #[test]
    fn parses_alarm_list() {
        let s = r#"<Alarms><Alarm ID="12" StartTime="06:45:00" Duration="01:30:00" Recurrence="WEEKDAYS" Enabled="1" RoomUUID="RINCON_A" ProgramURI="x-rincon-buzzer:0" ProgramMetaData="" PlayMode="SHUFFLE_NOREPEAT" Volume="18" IncludeLinkedZones="0"/></Alarms>"#;
        let a = &parse_alarm_list(s)[0];
        assert_eq!((a.hour, a.minute, a.duration_mins, a.volume), (6, 45, 90, 18));
        assert_eq!(a.days, vec![1, 2, 3, 4, 5]);
        assert_eq!(a.source_title, "Sonos Chime");
        assert!(a.enabled && a.shuffle);
        let args = alarm_args(a);
        assert!(args.contains(&("StartLocalTime", "06:45:00".to_string())));
        assert!(args.contains(&("Duration", "01:30:00".to_string())));
    }
}
