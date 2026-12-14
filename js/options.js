// Define async function
async function getExtensionConfig() {
    var items = await browser.storage.local.get();

    return {
        server: items.server || "",
        token: items.token || "",
        username: items.username || "",
        password: items.password || "",
        remember: items.remember || false,
    };
}

async function saveExtensionConfig(cfg) {
    return browser.storage.local.set(cfg);
}

async function logout(server, token) {
    // Make sure token exists
    if (token === "") return Promise.resolve();

    // Validate input
    if (server === "") {
        throw new Error("Server must not be empty");
    }

    // Create logout url
    var logoutURL = "";
    try {
        logoutURL = new URL(server);
        if (logoutURL.pathname.slice(-1) == "/") {
            logoutURL.pathname = logoutURL.pathname + "api/logout";
        } else {
            logoutURL.pathname = logoutURL.pathname + "/api/logout";
        }
    } catch(err) {
        throw new Error(`${server} is not a valid url`);
    }

    // Send logout request
    var response = await fetch(logoutURL, {
        method: "post",
        headers: {
            "Authorization": `Bearer ${token}`,
        }
    });

    if (!response.ok) {
        var err = await response.text();
        throw new Error(err);
    }

    return Promise.resolve();
}

async function login(server, username, password, remember) {
    // Validate input
    if (server === "") {
        throw new Error("Server must not be empty");
    }

    if (username === "") {
        throw new Error("Username must not be empty");
    }

    if (password === "") {
        throw new Error("Password must not be empty");
    }

    if (typeof remember !== 'boolean') {
        remember = false;
    }

    // Create login URL
    var loginURL = "";
    var loginPath = "api/v1/auth/login";
    try {
        loginURL = new URL(server);
        if (loginURL.pathname.slice(-1) == "/") {
            loginURL.pathname = loginURL.pathname + loginPath;
        } else {
            loginURL.pathname = loginURL.pathname + "/" + loginPath;
        }
    } catch(err) {
        throw new Error(`${server} is not a valid url`);
    }

    // Send login request
    var response = await fetch(loginURL, {
        method: "post",
        body: JSON.stringify({
            username: username,
            password: password,
            remember_me: remember,
        }),
        headers: {
            "Content-Type": "application/json",
        }
    });

    if (!response.ok) {
        var err = await response.text();
        throw new Error(err);
    }

    var jsonResp = await response.json(),
        token = jsonResp.message.token;

    return token;
}

// Define function for UI handler
var errorMessage = document.getElementById("error-message"),
    txtSession = document.getElementById("txt-session"),
    inputServer = document.getElementById("input-server"),
    inputUsername = document.getElementById("input-username"),
    inputPassword = document.getElementById("input-password"),
    inputRemember = document.getElementById("input-remember"),
    btnLogin = document.getElementById("btn-login"),
    loadingSign = document.getElementById("loading-sign"),
    accountBox = document.getElementById("account-box"),
    accountStatus = document.getElementById("account-status"),
    accountServer = document.getElementById("account-server"),
    accountUsername = document.getElementById("account-username"),
    btnOpenLibraries = document.getElementById("btn-open-libraries"),
    btnCheckConnection = document.getElementById("btn-check-connection"),
    btnLogout = document.getElementById("btn-logout"),
    connectionStatus = document.getElementById("connection-status"),
    config = {};

function showLoading() {
    btnLogin.style.display = "none";
    loadingSign.style.display = "block";
}

function hideLoading() {
    btnLogin.style.display = "block";
    loadingSign.style.display = "none";
}

function showError(msg) {
    errorMessage.style.display = "block";
    errorMessage.textContent = msg;
}

function hideError() {
    errorMessage.style.display = "none";
}

function showLoginForm() {
    accountBox.style.display = "none";
    inputServer.parentElement.style.display = "grid";
    txtSession.textContent = config.token === "" ? "No active session" : "Log in to Shiori";
}

function showAccountView() {
    inputServer.parentElement.style.display = "none";
    accountBox.style.display = "grid";
    accountStatus.textContent = "Logged in";
    accountServer.textContent = config.server;
    accountServer.href = config.server;
    btnOpenLibraries.href = config.server;
    accountUsername.textContent = config.username;
    connectionStatus.style.display = "none";
}

async function checkConnection() {
    connectionStatus.style.display = "block";
    connectionStatus.textContent = "Checking connection...";
    btnCheckConnection.style.pointerEvents = "none";

    try {
        var response = await fetch(new URL("api/v1/system/info", `${config.server.replace(/\/$/, "")}/`), {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${config.token}`,
            },
        });

        if (!response.ok) {
            throw new Error(`Connection failed: ${response.status} ${response.statusText}`);
        }

        connectionStatus.textContent = "Connection successful.";
    } catch (err) {
        connectionStatus.textContent = err instanceof Error ? err.message : String(err);
    } finally {
        btnCheckConnection.style.pointerEvents = "auto";
    }
}

async function btnLogoutClick() {
    await logout(config.server, config.token);
    config.token = "";
    config.username = "";
    config.password = "";
    await saveExtensionConfig(config);
    inputPassword.value = "";
    showLoginForm();
    txtSession.textContent = "Logged out";
}

getExtensionConfig()
    .then(cfg => {
        config = cfg;

        inputServer.value = cfg.server;
        inputUsername.value = cfg.username;
        inputPassword.value = cfg.password;
        inputRemember.checked = cfg.remember;

        if (cfg.token === "") {
            showLoginForm();
        } else {
            showAccountView();
        }
    })
    .catch(err => showError(err));

// Register event listener
async function btnLoginClick() {
    // Get input value
    var server = inputServer.value,
        username = inputUsername.value,
        password = inputPassword.value,
        remember = inputRemember.checked;

    // Make sure to log out first, using the currently saved server.
    await logout(config.server, config.token);

    // Login using input value
    var token = await login(server, username, password, remember);

    // Save input value and token to config
    config.server = server;
    config.token = token;
    config.username = username;
    config.password = password;
    config.remember = remember;
    await saveExtensionConfig(config);
    showAccountView();

    return Promise.resolve();
}

btnLogin.addEventListener("click", () => {
    hideError();
    showLoading();

    btnLoginClick()
        .catch(err => showError(err))
        .finally(() => hideLoading());
});

btnCheckConnection.addEventListener("click", () => {
    hideError();
    checkConnection();
});

btnLogout.addEventListener("click", () => {
    hideError();
    btnLogoutClick()
        .catch(err => showError(err));
});
