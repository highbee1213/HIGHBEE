import Contacts
import Foundation

final class ContactsService: ObservableObject {
    @Published var contacts: [DeviceContact] = []
    @Published var authorized: Bool = false

    private let store = CNContactStore()

    func refreshStatusAndLoad() {
        let status = CNContactStore.authorizationStatus(for: .contacts)
        authorized = (status == .authorized)
        if authorized {
            loadContacts()
        }
    }

    func requestAccess() {
        store.requestAccess(for: .contacts) { [weak self] granted, _ in
            DispatchQueue.main.async {
                self?.authorized = granted
                if granted { self?.loadContacts() }
            }
        }
    }

    private func loadContacts() {
        let keys: [CNKeyDescriptor] = [
            CNContactIdentifierKey as CNKeyDescriptor,
            CNContactGivenNameKey as CNKeyDescriptor,
            CNContactFamilyNameKey as CNKeyDescriptor,
            CNContactPhoneNumbersKey as CNKeyDescriptor,
            CNContactEmailAddressesKey as CNKeyDescriptor
        ]
        var results: [DeviceContact] = []
        let request = CNContactFetchRequest(keysToFetch: keys)
        try? store.enumerateContacts(with: request) { contact, _ in
            let fullName = "\(contact.givenName) \(contact.familyName)".trimmingCharacters(in: .whitespaces)
            guard !fullName.isEmpty else { return }
            let phone = contact.phoneNumbers.first?.value.stringValue ?? ""
            let email = (contact.emailAddresses.first?.value as String?) ?? ""
            results.append(DeviceContact(id: contact.identifier, name: fullName, phone: phone, email: email))
        }
        DispatchQueue.main.async {
            self.contacts = Array(results.sorted { $0.name < $1.name }.prefix(120))
        }
    }

    func matchUnique(name: String) -> DeviceContact? {
        let target = name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !target.isEmpty else { return nil }
        let exact = contacts.filter { $0.name.lowercased() == target }
        if exact.count == 1 { return exact.first }
        let first = target.split(separator: " ").first.map(String.init) ?? target
        let firstMatches = contacts.filter {
            ($0.name.lowercased().split(separator: " ").first.map(String.init) ?? "") == first
        }
        return firstMatches.count == 1 ? firstMatches.first : nil
    }
}
