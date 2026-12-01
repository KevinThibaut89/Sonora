import SwiftUI

/// One place for time-based things: a sleep timer for this room, and the system's alarms.
struct TimerAlarmsPopover: View {
    enum Tab: String, CaseIterable { case timer = "Sleep Timer", alarms = "Alarms" }

    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    @AppStorage("clockTab") private var tab: Tab = .timer
    @State private var editing: Alarm?

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Picker("", selection: $tab) {
                ForEach(Tab.allCases, id: \.self) { Text($0.rawValue).tag($0) }
            }
            .pickerStyle(.segmented)
            .labelsHidden()

            switch tab {
            case .timer: timer
            case .alarms:
                if let a = editing {
                    AlarmEditor(alarm: a, onDone: { editing = nil })
                } else {
                    alarmList
                }
            }
        }
        .padding(16)
        .popoverWidth(340)
        .task { await store.loadAlarms() }
    }

    // MARK: Sleep timer

    @ViewBuilder private var timer: some View {
        if let r = group.sleepTimerRemainingSecs {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(group.name) stops in").font(.caption).foregroundStyle(.secondary)
                    Text(Format.time(Double(r))).font(.system(size: 34, weight: .semibold).monospacedDigit())
                }
                Spacer()
                Button("Turn Off", role: .destructive) { store.setSleepTimer(group, minutes: 0) }
                    .buttonStyle(.glass)
            }
        } else {
            Text("Stop playing in \(group.name) after…").font(.callout).foregroundStyle(.secondary)
        }
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 8) {
            ForEach([15, 30, 45, 60, 90, 120], id: \.self) { m in
                Button { store.setSleepTimer(group, minutes: m) } label: {
                    Text(m < 60 ? "\(m) min" : (m % 60 == 0 ? "\(m / 60) h" : "\(m / 60) h \(m % 60)"))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.glass)
            }
        }
    }

    // MARK: Alarms

    @ViewBuilder private var alarmList: some View {
        if store.alarms.isEmpty {
            Text("No alarms yet. Alarms live on your speakers, so they ring even when this Mac is off.")
                .font(.callout).foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        ForEach(store.alarms, id: \.id) { a in
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(String(format: "%02d:%02d", a.hour, a.minute))
                        .font(.system(size: 26, weight: .semibold).monospacedDigit())
                        .foregroundStyle(a.enabled ? .primary : .secondary)
                    Text("\(AlarmFormat.days(a)) · \(store.player(a.roomId)?.name ?? "Room") · \(a.sourceTitle)")
                        .font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer()
                Toggle("", isOn: Binding(get: { a.enabled }, set: { on in
                    var b = a
                    b.enabled = on
                    store.saveAlarm(b, favoriteId: nil)
                }))
                .labelsHidden()
                .toggleStyle(.switch)
            }
            .contentShape(Rectangle())
            .onTapGesture { editing = a }
            .contextMenu {
                Button("Edit") { editing = a }
                Button("Delete", role: .destructive) { store.deleteAlarm(a) }
            }
        }
        Button {
            editing = Alarm(id: "", hour: 7, minute: 0, days: Data([1, 2, 3, 4, 5]), once: false, enabled: true,
                            roomId: group.coordinatorId, volume: 20, includeGroupedRooms: false, shuffle: false,
                            durationMins: 60, sourceTitle: "Sonos Chime", programUri: "", programMetadata: "")
        } label: {
            Label("New Alarm", systemImage: "plus").frame(maxWidth: .infinity)
        }
        .buttonStyle(.glass)
    }
}

enum AlarmFormat {
    static let symbols = ["S", "M", "T", "W", "T", "F", "S"]
    static let names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

    static func days(_ a: Alarm) -> String {
        if a.once { return "Once" }
        let d = Set(a.days)
        if d.count == 7 { return "Every day" }
        if d == Set<UInt8>([1, 2, 3, 4, 5]) { return "Weekdays" }
        if d == Set<UInt8>([0, 6]) { return "Weekends" }
        return a.days.sorted().map { names[Int($0)] }.joined(separator: " ")
    }
}

struct AlarmEditor: View {
    @Environment(SonosStore.self) private var store
    @State var alarm: Alarm
    let onDone: () -> Void
    @State private var sound: String = "__keep"

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            DatePicker("Time", selection: Binding(
                get: { Calendar.current.date(from: DateComponents(hour: Int(alarm.hour), minute: Int(alarm.minute))) ?? .now },
                set: { d in
                    let c = Calendar.current.dateComponents([.hour, .minute], from: d)
                    alarm.hour = UInt8(c.hour ?? 7)
                    alarm.minute = UInt8(c.minute ?? 0)
                }
            ), displayedComponents: .hourAndMinute)
            #if os(macOS)
            .datePickerStyle(.stepperField)
            #endif

            HStack(spacing: 6) {
                ForEach(0..<7, id: \.self) { i in
                    let on = !alarm.once && alarm.days.contains(UInt8(i))
                    Button {
                        alarm.once = false
                        if on { alarm.days.removeAll { $0 == UInt8(i) } } else { alarm.days.append(UInt8(i)) }
                        if alarm.days.isEmpty { alarm.once = true }
                    } label: {
                        Text(AlarmFormat.symbols[i]).font(.caption.weight(.bold)).frame(width: 30, height: 30)
                    }
                    .buttonStyle(.plain)
                    .glassEffect(on ? .regular.tint(Theme.accent.opacity(0.5)).interactive() : .regular.interactive(), in: .circle)
                    .help(AlarmFormat.names[i])
                }
            }
            Text(AlarmFormat.days(alarm)).font(.caption).foregroundStyle(.secondary)

            Picker("Room", selection: $alarm.roomId) {
                ForEach(store.players) { Text($0.name).tag($0.id) }
            }
            Picker("Sound", selection: $sound) {
                Text(alarm.sourceTitle).tag("__keep")
                Text("Sonos Chime").tag("")
                Divider()
                ForEach(store.visibleFavorites) { Text($0.title).tag($0.id) }
            }
            HStack {
                Text("Volume")
                Slider(value: Binding(get: { Double(alarm.volume) }, set: { alarm.volume = UInt16($0) }), in: 0...100)
                Text("\(alarm.volume)").monospacedDigit().foregroundStyle(.secondary).frame(width: 26)
            }
            Picker("Play for", selection: $alarm.durationMins) {
                ForEach([15, 30, 60, 90, 120, 180] as [UInt32], id: \.self) { Text($0 < 60 ? "\($0) min" : "\($0 / 60) h\($0 % 60 == 0 ? "" : " 30")").tag($0) }
            }
            Toggle("Include grouped rooms", isOn: $alarm.includeGroupedRooms)
            Toggle("Shuffle", isOn: $alarm.shuffle)

            HStack {
                if !alarm.id.isEmpty {
                    Button("Delete", role: .destructive) {
                        store.deleteAlarm(alarm)
                        onDone()
                    }
                }
                Spacer()
                Button("Cancel") { onDone() }
                Button("Save") {
                    store.saveAlarm(alarm, favoriteId: sound == "__keep" ? nil : sound)
                    onDone()
                }
                .buttonStyle(.glassProminent)
                .keyboardShortcut(.defaultAction)
            }
            .buttonStyle(.glass)
        }
        .controlSize(.small)
    }
}
