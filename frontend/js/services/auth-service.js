(() => {
  const api = window.EasyBitesApiClient;

  async function register(fullName, email, password) {
    const user = await api.request("auth/register", {
      method: "POST",
      body: JSON.stringify({ full_name: fullName, email, password })
    });
    return user;
  }

  async function login(email, password) {
    const result = await api.request("auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    window.sessionStorage.setItem("easybites_token", result.token);
    window.sessionStorage.setItem("easybites_user", JSON.stringify(result.user));
    return result.user;
  }

  function getCurrentUser() {
    try {
      return JSON.parse(window.sessionStorage.getItem("easybites_user") || "null");
    } catch {
      return null;
    }
  }

  function logout() {
    api.clearAuthentication();
  }

  window.EasyBitesAuthService = { register, login, getCurrentUser, logout };
})();
