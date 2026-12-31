import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Home } from "../Home";

vi.mock("../../lib/config", async (importOriginal) => {
	const original = await importOriginal<typeof import("../../lib/config")>();
	return { ...original, config: { ...original.config, apiUrl: "http://decree.test" } };
});

/** Serve only the given paths, like the gateway: everything else is a 404. */
function stubGateway(routes: Record<string, unknown>) {
	const fetchMock = vi.fn(async (request: Request) => {
		const body = routes[new URL(request.url).pathname];
		return body
			? Response.json(body)
			: Response.json({ code: 5, message: "Not Found" }, { status: 404 });
	});
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

function renderHome() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	render(
		<QueryClientProvider client={client}>
			<Home />
		</QueryClientProvider>,
	);
}

afterEach(() => vi.unstubAllGlobals());

describe("Home", () => {
	it("shows the server version", async () => {
		stubGateway({ "/v1/server/info": { version: "1.2.3", commit: "abc1234", features: {} } });
		renderHome();
		expect(await screen.findByText("Server v1.2.3 (abc1234)")).toBeInTheDocument();
	});

	it("leaves the version out when the server does not report it", async () => {
		const fetchMock = stubGateway({});
		renderHome();
		await waitFor(() => expect(fetchMock).toHaveBeenCalled());
		expect(screen.getByTestId("home-page")).toBeInTheDocument();
		expect(screen.queryByText(/^Server v/)).not.toBeInTheDocument();
	});
});
