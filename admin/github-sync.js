(function () {
  "use strict";

  var GH_STORAGE_KEY = "rabar_github_config_v1";
  var DEFAULT_CONFIG = {
    owner: "rabarmuhamad60-cyber",
    repo: "rabar",
    branch: "main",
    token: "",
    autoPublish: false
  };

  function getConfig() {
    try {
      var raw = localStorage.getItem(GH_STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_CONFIG);
      return Object.assign({}, DEFAULT_CONFIG, JSON.parse(raw));
    } catch (e) {
      return Object.assign({}, DEFAULT_CONFIG);
    }
  }

  function saveConfig(partial) {
    var next = Object.assign({}, getConfig(), partial);
    localStorage.setItem(GH_STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  function clearToken() {
    var cfg = getConfig();
    cfg.token = "";
    localStorage.setItem(GH_STORAGE_KEY, JSON.stringify(cfg));
    return cfg;
  }

  function isConfigured() {
    var cfg = getConfig();
    return Boolean(cfg.owner && cfg.repo && cfg.branch && cfg.token);
  }

  function utf8ToBase64(str) {
    var bytes = new TextEncoder().encode(str);
    var binary = "";
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    var clean = String(b64 || "").replace(/\s+/g, "");
    var binary = atob(clean);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function encodeRepoPath(path) {
    return String(path || "")
      .replace(/^\.?\//, "")
      .split("/")
      .map(encodeURIComponent)
      .join("/");
  }

  async function ghRequest(endpoint, options) {
    var cfg = getConfig();
    var headers = Object.assign(
      {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      },
      (options && options.headers) || {}
    );
    if (cfg.token) {
      headers.Authorization = "Bearer " + cfg.token;
    }

    var res = await fetch("https://api.github.com" + endpoint, Object.assign({}, options, { headers: headers }));
    var text = await res.text();
    var data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      data = { message: text };
    }

    if (!res.ok) {
      var msg = (data && data.message) ? data.message : ("GitHub API error (" + res.status + ")");
      var err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function testConnection() {
    var cfg = getConfig();
    if (!cfg.token) throw new Error("Missing GitHub Personal Access Token.");
    if (!cfg.owner || !cfg.repo) throw new Error("Missing repository owner or name.");

    var repoData = await ghRequest("/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo));
    var userData = null;
    try {
      userData = await ghRequest("/user");
    } catch (e) {
      userData = null;
    }

    var canPush = Boolean(repoData.permissions && (repoData.permissions.push || repoData.permissions.admin || repoData.permissions.maintain));
    return {
      ok: true,
      fullName: repoData.full_name,
      defaultBranch: repoData.default_branch,
      isPrivate: Boolean(repoData.private),
      canPush: canPush,
      userLogin: userData ? userData.login : cfg.owner,
      htmlUrl: repoData.html_url
    };
  }

  async function getFileSha(path) {
    var cfg = getConfig();
    try {
      var data = await ghRequest(
        "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) +
        "/contents/" + encodeRepoPath(path) + "?ref=" + encodeURIComponent(cfg.branch)
      );
      return data && data.sha ? data.sha : null;
    } catch (err) {
      if (err.status === 404) return null;
      throw err;
    }
  }

  async function commitBase64File(path, base64Content, message) {
    var cfg = getConfig();
    if (!isConfigured()) {
      throw new Error("GitHub is not connected. Add your GitHub Token in Settings.");
    }
    var cleanPath = String(path || "").replace(/^\.?\//, "");
    var sha = await getFileSha(cleanPath);
    var body = {
      message: message || ("Update " + cleanPath + " via RABAR Admin"),
      content: base64Content,
      branch: cfg.branch
    };
    if (sha) body.sha = sha;

    return ghRequest(
      "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) +
      "/contents/" + encodeRepoPath(cleanPath),
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      }
    );
  }

  async function commitTextFile(path, textContent, message) {
    return commitBase64File(path, utf8ToBase64(textContent), message);
  }

  function readFileAsBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result || "");
        var commaIdx = result.indexOf(",");
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = function () {
        reject(new Error("Failed to read selected file."));
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageFile(targetPath, file, message) {
    var b64 = await readFileAsBase64(file);
    return commitBase64File(
      targetPath,
      b64,
      message || ("Upload image " + targetPath + " via RABAR Admin")
    );
  }

  async function fetchLatestProductsJs() {
    var cfg = getConfig();
    if (cfg.token) {
      var data = await ghRequest(
        "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) +
        "/contents/products.js?ref=" + encodeURIComponent(cfg.branch)
      );
      return base64ToUtf8(data.content);
    }
    var rawUrl =
      "https://raw.githubusercontent.com/" +
      encodeURIComponent(cfg.owner) + "/" +
      encodeURIComponent(cfg.repo) + "/" +
      encodeURIComponent(cfg.branch) + "/products.js?t=" + Date.now();
    var res = await fetch(rawUrl);
    if (!res.ok) throw new Error("Could not fetch products.js from GitHub (" + res.status + ")");
    return res.text();
  }

  async function getPagesStatus() {
    var cfg = getConfig();
    if (!cfg.token) return null;
    try {
      return await ghRequest(
        "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/pages/builds/latest"
      );
    } catch (e) {
      return null;
    }
  }

  async function getRecentCommits(limit) {
    var cfg = getConfig();
    if (!cfg.token) return [];
    try {
      return await ghRequest(
        "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) +
        "/commits?sha=" + encodeURIComponent(cfg.branch) + "&per_page=" + (limit || 5)
      );
    } catch (e) {
      return [];
    }
  }

  window.RABAR_GITHUB = {
    getConfig: getConfig,
    saveConfig: saveConfig,
    clearToken: clearToken,
    isConfigured: isConfigured,
    testConnection: testConnection,
    commitTextFile: commitTextFile,
    uploadImageFile: uploadImageFile,
    fetchLatestProductsJs: fetchLatestProductsJs,
    getPagesStatus: getPagesStatus,
    getRecentCommits: getRecentCommits
  };
})();
