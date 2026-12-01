//! Finding a first speaker. Any one speaker is enough: the topology it reports lists
//! the whole household. Sources, fastest first: cached addresses, Bonjour
//! (`_sonos._tcp` through the system mDNSResponder, which also works across routed
//! VLANs with an mDNS reflector), then SSDP multicast.

#[cfg(target_vendor = "apple")]
use std::ffi::{CStr, CString, c_char, c_int, c_void};
use std::time::{Duration, Instant};

use tokio::net::UdpSocket;

use crate::topology::ip_from_location;

// ---------- Bonjour (dns_sd, part of libSystem) ----------

#[cfg(target_vendor = "apple")]
type DNSServiceRef = *mut c_void;
#[cfg(target_vendor = "apple")]
type BrowseReply = extern "C" fn(DNSServiceRef, u32, u32, i32, *const c_char, *const c_char, *const c_char, *mut c_void);
#[cfg(target_vendor = "apple")]
type ResolveReply = extern "C" fn(DNSServiceRef, u32, u32, i32, *const c_char, *const c_char, u16, u16, *const u8, *mut c_void);

#[cfg(target_vendor = "apple")]
unsafe extern "C" {
    fn DNSServiceBrowse(sd: *mut DNSServiceRef, flags: u32, if_index: u32, regtype: *const c_char, domain: *const c_char, cb: BrowseReply, ctx: *mut c_void) -> i32;
    fn DNSServiceResolve(sd: *mut DNSServiceRef, flags: u32, if_index: u32, name: *const c_char, regtype: *const c_char, domain: *const c_char, cb: ResolveReply, ctx: *mut c_void) -> i32;
    fn DNSServiceRefSockFD(sd: DNSServiceRef) -> c_int;
    fn DNSServiceProcessResult(sd: DNSServiceRef) -> i32;
    fn DNSServiceRefDeallocate(sd: DNSServiceRef);
}

#[cfg(target_vendor = "apple")]
struct Found {
    name: String,
    regtype: String,
    domain: String,
    if_index: u32,
}

#[cfg(target_vendor = "apple")]
extern "C" fn on_browse(_: DNSServiceRef, flags: u32, if_index: u32, err: i32, name: *const c_char, regtype: *const c_char, domain: *const c_char, ctx: *mut c_void) {
    const ADD: u32 = 0x2;
    if err != 0 || flags & ADD == 0 {
        return;
    }
    // SAFETY: ctx is the `Vec<Found>` owned by `bonjour_locations`, alive for the call.
    let out = unsafe { &mut *(ctx as *mut Vec<Found>) };
    let s = |p: *const c_char| unsafe { CStr::from_ptr(p) }.to_string_lossy().into_owned();
    out.push(Found { name: s(name), regtype: s(regtype), domain: s(domain), if_index });
}

#[cfg(target_vendor = "apple")]
extern "C" fn on_resolve(_: DNSServiceRef, _: u32, _: u32, err: i32, _: *const c_char, _: *const c_char, _: u16, txt_len: u16, txt: *const u8, ctx: *mut c_void) {
    if err != 0 || txt.is_null() {
        return;
    }
    // SAFETY: ctx is an `Option<String>` owned by the caller; txt is valid for txt_len bytes.
    let out = unsafe { &mut *(ctx as *mut Option<String>) };
    let bytes = unsafe { std::slice::from_raw_parts(txt, txt_len as usize) };
    *out = parse_txt_location(bytes);
}

/// TXT records are a sequence of length-prefixed `key=value` strings.
fn parse_txt_location(mut bytes: &[u8]) -> Option<String> {
    while let Some((&len, rest)) = bytes.split_first() {
        let len = len as usize;
        if rest.len() < len {
            break;
        }
        let entry = String::from_utf8_lossy(&rest[..len]);
        if let Some(v) = entry.strip_prefix("location=") {
            return Some(v.to_string());
        }
        bytes = &rest[len..];
    }
    None
}

#[cfg(target_vendor = "apple")]
/// Waits for the service's socket to become readable, then lets dns_sd dispatch callbacks.
fn pump(sd: DNSServiceRef, timeout: Duration) -> bool {
    let fd = unsafe { DNSServiceRefSockFD(sd) };
    if fd < 0 {
        return false;
    }
    let mut pfd = libc::pollfd { fd, events: libc::POLLIN, revents: 0 };
    let ms = timeout.as_millis().min(i32::MAX as u128) as c_int;
    let r = unsafe { libc::poll(&mut pfd, 1, ms) };
    if r > 0 && (pfd.revents & libc::POLLIN) != 0 {
        unsafe { DNSServiceProcessResult(sd) == 0 }
    } else {
        false
    }
}

#[cfg(target_vendor = "apple")]
/// Blocking Bonjour lookup returning speaker IPs (from the TXT `location` key).
pub fn bonjour_ips(timeout: Duration) -> Vec<String> {
    let regtype = CString::new("_sonos._tcp").unwrap();
    let mut found: Vec<Found> = Vec::new();
    let mut sd: DNSServiceRef = std::ptr::null_mut();
    let err = unsafe {
        DNSServiceBrowse(&mut sd, 0, 0, regtype.as_ptr(), std::ptr::null(), on_browse, &mut found as *mut _ as *mut c_void)
    };
    if err != 0 || sd.is_null() {
        return Vec::new();
    }
    let deadline = Instant::now() + timeout;
    let mut first_at: Option<Instant> = None;
    while Instant::now() < deadline {
        pump(sd, Duration::from_millis(150));
        if !found.is_empty() {
            let t = *first_at.get_or_insert_with(Instant::now);
            // Results arrive in a burst; stop shortly after the first one.
            if t.elapsed() > Duration::from_millis(250) {
                break;
            }
        }
    }
    unsafe { DNSServiceRefDeallocate(sd) };

    let mut ips = Vec::new();
    for f in found {
        let (Ok(name), Ok(rt), Ok(dom)) = (CString::new(f.name), CString::new(f.regtype), CString::new(f.domain)) else { continue };
        let mut loc: Option<String> = None;
        let mut rsd: DNSServiceRef = std::ptr::null_mut();
        let err = unsafe {
            DNSServiceResolve(&mut rsd, 0, f.if_index, name.as_ptr(), rt.as_ptr(), dom.as_ptr(), on_resolve, &mut loc as *mut _ as *mut c_void)
        };
        if err == 0 && !rsd.is_null() {
            let until = Instant::now() + Duration::from_millis(800);
            while loc.is_none() && Instant::now() < until {
                pump(rsd, Duration::from_millis(100));
            }
            unsafe { DNSServiceRefDeallocate(rsd) };
        }
        if let Some(ip) = loc.as_deref().and_then(ip_from_location) {
            if !ips.contains(&ip) {
                ips.push(ip);
            }
        }
        if ips.len() >= 3 {
            break; // plenty of seeds
        }
    }
    ips
}

/// Everywhere without Apple's Bonjour (Linux, e.g. the Home Assistant app): our own mDNS query.
#[cfg(not(target_vendor = "apple"))]
pub fn bonjour_ips(timeout: Duration) -> Vec<String> {
    mdns_ips(timeout)
}

// ---------- Plain mDNS (portable) ----------

/// DNS question for `name` (PTR, class IN), as an mDNS multicast query.
fn ptr_query(name: &str) -> Vec<u8> {
    let mut q = vec![0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0];
    for label in name.split('.') {
        q.push(label.len() as u8);
        q.extend_from_slice(label.as_bytes());
    }
    q.extend_from_slice(&[0, 0, 12, 0, 1]);
    q
}

/// Sonos answers with a TXT record holding `location=http://<ip>:1400/…`; scanning the raw packet
/// for it avoids a full DNS parser (and its name-compression edge cases).
fn scan_locations(pkt: &[u8]) -> Vec<String> {
    let needle = b"location=http://";
    let mut out = Vec::new();
    let mut i = 0;
    while i + needle.len() <= pkt.len() {
        if &pkt[i..i + needle.len()] == needle {
            let start = i + "location=".len();
            let end = pkt[start..].iter().position(|b| !(0x21..0x7f).contains(b)).map(|e| start + e).unwrap_or(pkt.len());
            if let Some(ip) = std::str::from_utf8(&pkt[start..end]).ok().and_then(ip_from_location) {
                if !out.contains(&ip) {
                    out.push(ip);
                }
            }
            i = end;
        } else {
            i += 1;
        }
    }
    out
}

/// Blocking multicast-DNS lookup for `_sonos._tcp`, sharing port 5353 with any system responder.
/// Works across VLANs when the router reflects mDNS (as it must for Sonos apps to work there).
pub fn mdns_ips(timeout: Duration) -> Vec<String> {
    use socket2::{Domain, Protocol, Socket, Type};
    use std::net::{Ipv4Addr, SocketAddrV4};
    let group = Ipv4Addr::new(224, 0, 0, 251);
    let Ok(sock) = Socket::new(Domain::IPV4, Type::DGRAM, Some(Protocol::UDP)) else { return Vec::new() };
    let _ = sock.set_reuse_address(true);
    #[cfg(unix)]
    let _ = sock.set_reuse_port(true);
    if sock.bind(&SocketAddrV4::new(Ipv4Addr::UNSPECIFIED, 5353).into()).is_err() {
        return Vec::new();
    }
    let _ = sock.join_multicast_v4(&group, &Ipv4Addr::UNSPECIFIED);
    let _ = sock.set_multicast_loop_v4(false);
    let _ = sock.set_read_timeout(Some(Duration::from_millis(150)));
    let sock: std::net::UdpSocket = sock.into();
    let query = ptr_query("_sonos._tcp.local");
    let dest = SocketAddrV4::new(group, 5353);
    let deadline = Instant::now() + timeout;
    let mut ips: Vec<String> = Vec::new();
    let mut first: Option<Instant> = None;
    let mut sent: Option<Instant> = None;
    let mut buf = [0u8; 9000];
    while Instant::now() < deadline {
        if sent.is_none_or(|t| t.elapsed() > Duration::from_millis(900)) {
            let _ = sock.send_to(&query, dest);
            sent = Some(Instant::now());
        }
        if let Ok((n, _)) = sock.recv_from(&mut buf) {
            for ip in scan_locations(&buf[..n]) {
                if !ips.contains(&ip) {
                    ips.push(ip);
                    first.get_or_insert_with(Instant::now);
                }
            }
        }
        if first.is_some_and(|t| t.elapsed() > Duration::from_millis(700)) {
            break;
        }
    }
    ips
}

// ---------- SSDP ----------

pub async fn ssdp_ips(timeout: Duration) -> Vec<String> {
    let Ok(sock) = UdpSocket::bind("0.0.0.0:0").await else { return Vec::new() };
    let msg = "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: urn:schemas-upnp-org:device:ZonePlayer:1\r\n\r\n";
    for _ in 0..2 {
        let _ = sock.send_to(msg.as_bytes(), "239.255.255.250:1900").await;
    }
    let mut ips = Vec::new();
    let mut buf = [0u8; 2048];
    let deadline = tokio::time::Instant::now() + timeout;
    while let Ok(Ok((n, _))) = tokio::time::timeout_at(deadline, sock.recv_from(&mut buf)).await {
        let text = String::from_utf8_lossy(&buf[..n]);
        let loc = text
            .lines()
            .find_map(|l| l.split_once(':').filter(|(k, _)| k.eq_ignore_ascii_case("location")).map(|(_, v)| v.trim().to_string()));
        if let Some(ip) = loc.as_deref().and_then(ip_from_location) {
            if !ips.contains(&ip) {
                ips.push(ip);
            }
        }
    }
    ips
}

/// Runs Bonjour and SSDP concurrently and returns as soon as either finds speakers.
pub async fn discover() -> Vec<String> {
    let bonjour = tokio::task::spawn_blocking(|| bonjour_ips(Duration::from_secs(3)));
    let ssdp = ssdp_ips(Duration::from_secs(3));
    tokio::pin!(bonjour, ssdp);
    let mut bonjour_done = false;
    let mut ssdp_done = false;
    loop {
        tokio::select! {
            r = &mut bonjour, if !bonjour_done => {
                bonjour_done = true;
                let ips = r.unwrap_or_default();
                if !ips.is_empty() { return ips; }
            }
            ips = &mut ssdp, if !ssdp_done => {
                ssdp_done = true;
                if !ips.is_empty() { return ips; }
            }
            else => return Vec::new(),
        }
    }
}

/// Local address the speakers can reach us on (the interface routing towards `speaker_ip`).
pub fn local_ip_towards(speaker_ip: &str) -> Option<String> {
    let s = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect((speaker_ip, 1400)).ok()?;
    Some(s.local_addr().ok()?.ip().to_string())
}

#[derive(Debug, Clone, Default)]
pub struct DeviceInfo {
    pub model: String,
    pub has_tv: bool,
    pub has_line_in: bool,
}

/// Reads `device_description.xml` for the model name and input capabilities.
pub async fn device_info(http: &reqwest::Client, ip: &str) -> DeviceInfo {
    let url = format!("http://{ip}:1400/xml/device_description.xml");
    let Ok(resp) = http.get(url).send().await else { return DeviceInfo::default() };
    let Ok(text) = resp.text().await else { return DeviceInfo::default() };
    let Ok(doc) = crate::xml::parse(&text) else { return DeviceInfo::default() };
    let model = doc
        .find("device")
        .and_then(|d| d.child_text("modelName"))
        .unwrap_or("Sonos")
        .trim_start_matches("Sonos ")
        .to_string();
    let services: Vec<&str> = collect_service_types(&doc);
    DeviceInfo {
        model,
        has_tv: services.iter().any(|s| s.contains(":HTControl:")),
        has_line_in: services.iter().any(|s| s.contains(":AudioIn:")),
    }
}

fn collect_service_types(el: &crate::xml::Element) -> Vec<&str> {
    let mut out = Vec::new();
    if el.local_name() == "serviceType" {
        out.push(el.text.trim());
    }
    for c in &el.children {
        out.extend(collect_service_types(c));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mdns_packet_helpers() {
        let q = ptr_query("_sonos._tcp.local");
        assert_eq!(&q[12..19], b"\x06_sonos");
        let mut pkt = vec![0u8; 20];
        pkt.extend_from_slice(b"\x3flocation=http://192.168.1.71:1400/xml/device_description.xml\x0avers=5");
        assert_eq!(scan_locations(&pkt), vec!["192.168.1.71".to_string()]);
    }

    #[test]
    fn txt_location() {
        let mut txt = Vec::new();
        for e in ["vers=5", "location=http://192.168.1.71:1400/xml/device_description.xml", "x=y"] {
            txt.push(e.len() as u8);
            txt.extend_from_slice(e.as_bytes());
        }
        assert_eq!(parse_txt_location(&txt).as_deref(), Some("http://192.168.1.71:1400/xml/device_description.xml"));
    }
}
