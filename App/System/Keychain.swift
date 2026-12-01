import Foundation
import Security

/// Music-service sign-ins live in the login Keychain, one item per service.
enum CredentialStore {
    private static let service = "app.sonora.mac.music-service"

    static func save(_ c: ServiceCredentials) {
        let payload: [String: String] = ["token": c.token, "key": c.key, "deviceId": c.deviceId, "householdId": c.householdId]
        guard let data = try? JSONSerialization.data(withJSONObject: payload) else { return }
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: String(c.serviceId)]
        let update: [String: Any] = [kSecValueData as String: data]
        if SecItemUpdate(query as CFDictionary, update as CFDictionary) == errSecItemNotFound {
            var add = query
            add[kSecValueData as String] = data
            add[kSecAttrLabel as String] = "Sonora music service sign-in"
            SecItemAdd(add as CFDictionary, nil)
        }
    }

    static func delete(_ serviceId: UInt32) {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: String(serviceId)]
        SecItemDelete(query as CFDictionary)
    }

    static func loadAll() -> [ServiceCredentials] {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service,
            kSecMatchLimit as String: kSecMatchLimitAll, kSecReturnAttributes as String: true, kSecReturnData as String: true,
        ]
        var out: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &out) == errSecSuccess, let items = out as? [[String: Any]] else { return [] }
        return items.compactMap { item in
            guard let account = item[kSecAttrAccount as String] as? String, let sid = UInt32(account),
                  let data = item[kSecValueData as String] as? Data,
                  let d = try? JSONSerialization.jsonObject(with: data) as? [String: String],
                  let token = d["token"], let key = d["key"], let dev = d["deviceId"], let hh = d["householdId"] else { return nil }
            return ServiceCredentials(serviceId: sid, token: token, key: key, deviceId: dev, householdId: hh)
        }
    }
}
