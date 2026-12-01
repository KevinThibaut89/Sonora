//! Parsing of GENA NOTIFY bodies and the `LastChange` documents inside them.

use std::collections::HashMap;

use crate::xml;

/// `<e:propertyset>` → property name → raw (unescaped) value.
pub fn parse_propertyset(body: &str) -> HashMap<String, String> {
    let mut out = HashMap::new();
    if let Ok(doc) = xml::parse(body) {
        for prop in doc.children_named("property") {
            for c in &prop.children {
                out.insert(c.local_name().to_string(), c.text.clone());
            }
        }
    }
    out
}

/// `LastChange` → variable → value. Only the Master channel (or channel-less)
/// variables are kept; `DialogLevel`/`NightMode` style EQ entries are included as-is.
pub fn parse_last_change(s: &str) -> HashMap<String, String> {
    let mut out = HashMap::new();
    let Ok(doc) = xml::parse(s) else { return out };
    let Some(instance) = doc.find("InstanceID") else { return out };
    for v in &instance.children {
        if let Some(ch) = v.attr("channel") {
            if ch != "Master" {
                continue;
            }
        }
        let key = match (v.local_name(), v.attr("type")) {
            ("EQValue", Some(t)) => t.to_string(),
            (name, _) => name.to_string(),
        };
        out.insert(key, v.attr("val").unwrap_or_default().to_string());
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rendering_control_last_change() {
        let lc = r#"<Event xmlns="urn:schemas-upnp-org:metadata-1-0/RCS/"><InstanceID val="0"><Volume channel="Master" val="23"/><Volume channel="LF" val="100"/><Mute channel="Master" val="0"/><Bass val="2"/><NightMode val="1"/><DialogLevel val="0"/></InstanceID></Event>"#;
        let body = format!(
            r#"<e:propertyset xmlns:e="urn:schemas-upnp-org:event-1-0"><e:property><LastChange>{}</LastChange></e:property></e:propertyset>"#,
            xml::escape(lc)
        );
        let props = parse_propertyset(&body);
        let vars = parse_last_change(&props["LastChange"]);
        assert_eq!(vars["Volume"], "23");
        assert_eq!(vars["Mute"], "0");
        assert_eq!(vars["Bass"], "2");
        assert_eq!(vars["NightMode"], "1");
    }
}
