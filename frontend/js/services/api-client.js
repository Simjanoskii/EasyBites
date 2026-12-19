(() => {
  const configuredBaseUrl = document.querySelector('meta[name="easybites-api-base-url"]')?.content.trim();
  const baseUrl = (configuredBaseUrl || "http://127.0.0.1:8000/api/v1").replace(/\/+$/, "");

  function getToken() {
    return window.sessionStorage.getItem("easybites_token") || "";
  }

  function clearAuthentication() {
    window.sessionStorage.removeItem("easybites_token");
    window.sessionStorage.removeItem("easybites_user");
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    let response;
    try {
      response = await fetch(`${baseUrl}/${path.replace(/^\/+/, "")}`, {
        ...options,
        headers
      });
    } catch (error) {
      throw new Error("The server could not be reached. Please try again.");
    }

    let result = null;
    try {
      result = await response.json();
    } catch {
      result = null;
    }

    if (response.status === 401) {
      clearAuthentication();
      window.dispatchEvent(new CustomEvent("easybites:unauthorized"));
      throw new Error(typeof result?.error === "string" ? result.error : "Please sign in again.");
    }
    if (response.status === 403) {
      throw new Error(typeof result?.error === "string" ? result.error : "You do not have permission to perform this action.");
    }
    if (!response.ok) {
      throw new Error(typeof result?.error === "string" ? result.error : "The request could not be completed.");
    }
    return result?.data ?? result;
  }

  window.EasyBitesApiClient = { baseUrl, getToken, clearAuthentication, request };
})();
