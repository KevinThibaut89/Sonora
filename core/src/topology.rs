//! ZoneGroupTopology: which players exist and how they are grouped.

use crate::xml;

#[derive(Debug, Clone, PartialEq)]
pub struct Member {
    pub uuid: String,
    pub name: String,
    pub ip: String,
    pub icon: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ZoneGroup {
    pub id: String,
    pub coordinator: String,
    pub members: Vec<Member>,
}

pub fn ip_from_location(loc: &str) -> Option<String> {
    let rest = loc.split("//").nth(1)?;
    let host = rest.split('/').next()?;
    Some(host.split(':').next()?.to_string())
}

/// Parses the (already unescaped) `ZoneGroupState` document. Invisible members
/// (bonded surrounds, subs, the second speaker of a stereo pair) are dropped.
pub fn parse_zone_group_state(s: &str) -> Vec<ZoneGroup> {
    let Ok(doc) = xml::parse(s) else { return Vec::new() };
    let Some(groups) = doc.find("ZoneGroups") else { return Vec::new() };
    let mut out = Vec::new();
    for g in groups.children_named("ZoneGroup") {
        let coordinator = g.attr("Coordinator").unwrap_or_default().to_string();
        let mut members: Vec<Member> = g
            .children_named("ZoneGroupMember")
            .filter(|m| m.attr("Invisible") != Some("1"))
            .filter_map(|m| {
                Some(Member {
                    uuid: m.attr("UUID")?.to_string(),
                    name: m.attr("ZoneName").unwrap_or("Speaker").to_string(),
                    ip: ip_from_location(m.attr("Location")?)?,
                    icon: m
                        .attr("Icon")
                        .unwrap_or_default()
                        .trim_start_matches("x-rincon-roomicon:")
                        .to_string(),
                })
            })
            .collect();
        if members.is_empty() || coordinator.is_empty() {
            continue;
        }
        // Coordinator first, then alphabetical.
        members.sort_by(|a, b| {
            (a.uuid != coordinator, a.name.to_lowercase()).cmp(&(b.uuid != coordinator, b.name.to_lowercase()))
        });
        out.push(ZoneGroup {
            id: g.attr("ID").unwrap_or_default().to_string(),
            coordinator,
            members,
        });
    }
    out.sort_by_key(|g| g.members[0].name.to_lowercase());
    out
}

#[derive(Debug, Clone, PartialEq)]
pub struct Vanished {
    pub uuid: String,
    pub name: String,
    pub model: String,
}

fn friendly_model(code: &str) -> String {
    match code {
        "ZP90" => "Connect".into(),
        "ZP80" => "ZonePlayer 80".into(),
        "ZP100" | "ZP120" => "Connect:Amp".into(),
        "S1" => "Play:1".into(),
        "S3" => "Play:3".into(),
        "S5" => "Play:5".into(),
        other => other.to_string(),
    }
}

/// Speakers the household knows about but that currently don't respond.
pub fn parse_vanished(s: &str) -> Vec<Vanished> {
    let Ok(doc) = xml::parse(s) else { return Vec::new() };
    let Some(v) = doc.find("VanishedDevices") else { return Vec::new() };
    let mut out: Vec<Vanished> = v
        .children_named("Device")
        .filter_map(|d| {
            Some(Vanished {
                uuid: d.attr("UUID")?.to_string(),
                name: d.attr("ZoneName").unwrap_or("Speaker").to_string(),
                model: friendly_model(d.attr("ModelInfo").unwrap_or("")),
            })
        })
        .collect();
    out.sort_by_key(|d| d.name.to_lowercase());
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::soap::parse_response;

    #[test]
    fn parses_real_household() {
        let t = include_str!("../tests/fixtures/zone_group_state_response.xml");
        let args = parse_response("GetZoneGroupState", true, t).unwrap();
        let groups = parse_zone_group_state(args.get("ZoneGroupState"));
        assert_eq!(groups.len(), 4);
        let names: Vec<_> = groups.iter().map(|g| g.members[0].name.as_str()).collect();
        assert_eq!(names, ["Bathroom", "Beam", "Bedroom", "Hobby Room"]);
        let bedroom = &groups[2];
        assert_eq!(bedroom.coordinator, "RINCON_00000000000101400");
        assert_eq!(bedroom.members[0].ip, "192.168.1.71");
        assert_eq!(bedroom.members[0].icon, "bedroom");
    }

    #[test]
    fn vanished_living_room() {
        let s = r#"<ZoneGroupState><ZoneGroups/><VanishedDevices><Device UUID="RINCON_0006" ZoneName="Living Room" Reason="UNKNOWN" ModelInfo="ZP90"/></VanishedDevices></ZoneGroupState>"#;
        assert_eq!(parse_vanished(s), vec![Vanished { uuid: "RINCON_0006".into(), name: "Living Room".into(), model: "Connect".into() }]);
    }

    #[test]
    fn ip_parsing() {
        assert_eq!(ip_from_location("http://10.1.2.3:1400/xml/device_description.xml").as_deref(), Some("10.1.2.3"));
    }
}
