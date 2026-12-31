import XCTest
@testable import HIGHBEE

final class LocalCommandRouterTests: XCTestCase {
    func testRoutesOpenWhatsApp() {
        let plan = LocalCommandRouter.tryRoute("Hey Highbee, open WhatsApp")
        XCTAssertEqual(plan?.intent, "open_app")
        XCTAssertEqual(plan?.query, "whatsapp")
    }

    func testRoutesMapsNavigation() {
        let plan = LocalCommandRouter.tryRoute("Navigate to Lagos Airport")
        XCTAssertEqual(plan?.intent, "navigate")
        XCTAssertEqual(plan?.query, "Lagos Airport")
    }

    func testRoutesSleepCommand() {
        XCTAssertEqual(LocalCommandRouter.tryRoute("Go to sleep")?.intent, "go_to_sleep")
    }

    func testDefersMultiStepCommands() {
        XCTAssertNil(LocalCommandRouter.tryRoute("Open Maps and then remind me to call Mom"))
    }
}
