//! A tiny, allocation-light XML DOM parser. Sonos documents are small and well formed,
//! so this avoids a heavyweight dependency and lets the rest of the core navigate trees
//! by local (prefix-less) names.

use std::fmt;

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Element {
    pub name: String,
    pub attrs: Vec<(String, String)>,
    pub children: Vec<Element>,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct XmlError(pub String);

impl fmt::Display for XmlError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}
impl std::error::Error for XmlError {}

fn local(name: &str) -> &str {
    name.rsplit(':').next().unwrap_or(name)
}

impl Element {
    pub fn local_name(&self) -> &str {
        local(&self.name)
    }

    pub fn attr(&self, name: &str) -> Option<&str> {
        self.attrs
            .iter()
            .find(|(k, _)| k == name || local(k) == name)
            .map(|(_, v)| v.as_str())
    }

    pub fn child(&self, name: &str) -> Option<&Element> {
        self.children.iter().find(|c| c.local_name() == name)
    }

    pub fn children_named<'a>(&'a self, name: &'a str) -> impl Iterator<Item = &'a Element> + 'a {
        self.children.iter().filter(move |c| c.local_name() == name)
    }

    /// Trimmed text of a direct child, `None` when missing or empty.
    pub fn child_text(&self, name: &str) -> Option<&str> {
        self.child(name)
            .map(|c| c.text.trim())
            .filter(|t| !t.is_empty())
    }

    /// Depth-first search for the first descendant (or self) with this local name.
    pub fn find(&self, name: &str) -> Option<&Element> {
        if self.local_name() == name {
            return Some(self);
        }
        self.children.iter().find_map(|c| c.find(name))
    }
}

fn find_from(input: &str, from: usize, pat: &str) -> Result<usize, XmlError> {
    input[from..]
        .find(pat)
        .map(|p| p + from)
        .ok_or_else(|| XmlError(format!("unterminated construct, expected `{pat}`")))
}

#[inline]
fn is_ws(b: u8) -> bool {
    matches!(b, b' ' | b'\t' | b'\r' | b'\n')
}

pub fn parse(input: &str) -> Result<Element, XmlError> {
    let b = input.as_bytes();
    let len = b.len();
    let mut i = 0;
    let mut stack: Vec<Element> = Vec::with_capacity(16);

    // Attaches a finished element to its parent, or returns it when it is the root.
    fn close(stack: &mut Vec<Element>, el: Element) -> Option<Element> {
        match stack.last_mut() {
            Some(parent) => {
                parent.children.push(el);
                None
            }
            None => Some(el),
        }
    }

    while i < len {
        if b[i] != b'<' {
            let start = i;
            while i < len && b[i] != b'<' {
                i += 1;
            }
            if let Some(top) = stack.last_mut() {
                top.text.push_str(&unescape(&input[start..i]));
            }
            continue;
        }
        let rest = &input[i..];
        if rest.starts_with("<?") {
            i = find_from(input, i, "?>")? + 2;
        } else if rest.starts_with("<!--") {
            i = find_from(input, i, "-->")? + 3;
        } else if rest.starts_with("<![CDATA[") {
            let end = find_from(input, i + 9, "]]>")?;
            if let Some(top) = stack.last_mut() {
                top.text.push_str(&input[i + 9..end]);
            }
            i = end + 3;
        } else if rest.starts_with("<!") {
            i = find_from(input, i, ">")? + 1;
        } else if rest.starts_with("</") {
            let end = find_from(input, i, ">")?;
            let el = stack
                .pop()
                .ok_or_else(|| XmlError("unexpected closing tag".into()))?;
            i = end + 1;
            if let Some(root) = close(&mut stack, el) {
                return Ok(root);
            }
        } else {
            i += 1;
            let name_start = i;
            while i < len && !is_ws(b[i]) && b[i] != b'>' && b[i] != b'/' {
                i += 1;
            }
            let mut el = Element {
                name: input[name_start..i].to_string(),
                ..Default::default()
            };
            let mut self_closing = false;
            loop {
                while i < len && is_ws(b[i]) {
                    i += 1;
                }
                if i >= len {
                    return Err(XmlError("unterminated start tag".into()));
                }
                if b[i] == b'/' {
                    self_closing = true;
                    i = find_from(input, i, ">")? + 1;
                    break;
                }
                if b[i] == b'>' {
                    i += 1;
                    break;
                }
                let an_start = i;
                while i < len && b[i] != b'=' && !is_ws(b[i]) && b[i] != b'>' {
                    i += 1;
                }
                let an = input[an_start..i].to_string();
                while i < len && is_ws(b[i]) {
                    i += 1;
                }
                if i >= len || b[i] != b'=' {
                    // Attribute without value; tolerate it.
                    el.attrs.push((an, String::new()));
                    continue;
                }
                i += 1;
                while i < len && is_ws(b[i]) {
                    i += 1;
                }
                if i >= len || (b[i] != b'"' && b[i] != b'\'') {
                    return Err(XmlError("expected quoted attribute value".into()));
                }
                let q = b[i];
                i += 1;
                let vs = i;
                while i < len && b[i] != q {
                    i += 1;
                }
                if i >= len {
                    return Err(XmlError("unterminated attribute value".into()));
                }
                el.attrs.push((an, unescape(&input[vs..i])));
                i += 1;
            }
            if self_closing {
                if let Some(root) = close(&mut stack, el) {
                    return Ok(root);
                }
            } else {
                stack.push(el);
            }
        }
    }
    Err(XmlError("document has no complete root element".into()))
}

pub fn escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 8);
    for c in s.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(c),
        }
    }
    out
}

pub fn unescape(s: &str) -> String {
    if !s.contains('&') {
        return s.to_string();
    }
    let mut out = String::with_capacity(s.len());
    let mut rest = s;
    while let Some(p) = rest.find('&') {
        out.push_str(&rest[..p]);
        let after = &rest[p..];
        match after.find(';') {
            Some(end) if end <= 10 => {
                let ent = &after[1..end];
                let decoded = match ent {
                    "lt" => Some('<'),
                    "gt" => Some('>'),
                    "amp" => Some('&'),
                    "quot" => Some('"'),
                    "apos" => Some('\''),
                    _ if ent.starts_with("#x") || ent.starts_with("#X") => {
                        u32::from_str_radix(&ent[2..], 16).ok().and_then(char::from_u32)
                    }
                    _ if ent.starts_with('#') => ent[1..].parse().ok().and_then(char::from_u32),
                    _ => None,
                };
                match decoded {
                    Some(c) => {
                        out.push(c);
                        rest = &after[end + 1..];
                    }
                    None => {
                        out.push('&');
                        rest = &after[1..];
                    }
                }
            }
            _ => {
                out.push('&');
                rest = &after[1..];
            }
        }
    }
    out.push_str(rest);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_nested_with_prefixes_and_entities() {
        let doc = parse(
            r#"<?xml version="1.0"?><s:Envelope xmlns:s="x"><s:Body><u:R><A>1 &amp; 2</A><B v='q&quot;'/><C><![CDATA[<raw>]]></C></u:R></s:Body></s:Envelope>"#,
        )
        .unwrap();
        let r = doc.child("Body").unwrap().child("R").unwrap();
        assert_eq!(r.child_text("A"), Some("1 & 2"));
        assert_eq!(r.child("B").unwrap().attr("v"), Some("q\""));
        assert_eq!(r.child_text("C"), Some("<raw>"));
    }

    #[test]
    fn double_escaped_payload_roundtrip() {
        let inner = "<Event><Volume channel=\"Master\" val=\"12\"/></Event>";
        let outer = format!("<LastChange>{}</LastChange>", escape(inner));
        let doc = parse(&outer).unwrap();
        let ev = parse(&doc.text).unwrap();
        assert_eq!(ev.child("Volume").unwrap().attr("val"), Some("12"));
    }

    #[test]
    fn unicode_and_numeric_entities() {
        assert_eq!(unescape("Beyonc&#233; &#x263A; caf\u{e9}"), "Beyoncé ☺ café");
        assert_eq!(unescape("AT&T &bogus;"), "AT&T &bogus;");
    }
}
