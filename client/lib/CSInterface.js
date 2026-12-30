/**
 * Minimal, standards-compliant Adobe CEP CSInterface bridge.
 * Compatible with CEP 9 through CEP 12+ (After Effects CC 2019 – 2026+).
 */
(function (global) {
  "use strict";

  var SystemPath = {
    USER_DATA: "userData",
    COMMON_FILES: "commonFiles",
    MY_DOCUMENTS: "myDocuments",
    APPLICATION: "application",
    EXTENSION: "extension",
    HOST_APPLICATION: "hostApplication"
  };

  function CSEvent(type, scope, appId, extensionId) {
    this.type = type;
    this.scope = scope || "APPLICATION";
    this.appId = appId || "";
    this.extensionId = extensionId || "";
    this.data = "";
  }

  function CSInterface() {
    this.hostEnvironment = null;
    try {
      if (global.__adobe_cep__) {
        this.hostEnvironment = JSON.parse(global.__adobe_cep__.getHostEnvironment());
      }
    } catch (e) {
      this.hostEnvironment = null;
    }
  }

  CSInterface.THEME_COLOR_CHANGED_EVENT = "com.adobe.csxs.events.ThemeColorChanged";

  CSInterface.prototype.isInCEP = function () {
    return typeof global.__adobe_cep__ !== "undefined";
  };

  CSInterface.prototype.getHostEnvironment = function () {
    try {
      if (global.__adobe_cep__) {
        this.hostEnvironment = JSON.parse(global.__adobe_cep__.getHostEnvironment());
      }
    } catch (e) {
      // Keep cached value
    }
    return this.hostEnvironment;
  };

  CSInterface.prototype.getApplicationID = function () {
    return this.hostEnvironment ? this.hostEnvironment.appId : "";
  };

  CSInterface.prototype.getExtensionID = function () {
    if (global.__adobe_cep__ && typeof global.__adobe_cep__.getExtensionId === "function") {
      return global.__adobe_cep__.getExtensionId();
    }
    return "";
  };

  CSInterface.prototype.getSystemPath = function (pathType) {
    if (!global.__adobe_cep__) return "";
    var path = decodeURI(global.__adobe_cep__.getSystemPath(pathType));
    var OSVersion = this.getOSInformation();
    if (OSVersion.indexOf("Windows") >= 0) {
      path = path.replace("file:///", "");
    } else if (OSVersion.indexOf("Mac") >= 0) {
      path = path.replace("file://", "");
    }
    return path;
  };

  CSInterface.prototype.getOSInformation = function () {
    var userAgent = navigator.userAgent;
    if (navigator.platform === "Win32" || navigator.platform === "Windows") {
      return "Windows";
    }
    if (navigator.platform === "MacIntel" || userAgent.indexOf("Mac") >= 0) {
      return "Mac";
    }
    return "Unknown";
  };

  CSInterface.prototype.evalScript = function (script, callback) {
    if (!global.__adobe_cep__) {
      if (typeof callback === "function") {
        callback("EvalScript error.");
      }
      return;
    }
    var cb = typeof callback === "function" ? callback : function () {};
    global.__adobe_cep__.evalScript(script, cb);
  };

  CSInterface.prototype.addEventListener = function (type, listener, obj) {
    if (global.__adobe_cep__) {
      global.__adobe_cep__.addEventListener(type, listener, obj);
    }
  };

  CSInterface.prototype.removeEventListener = function (type, listener, obj) {
    if (global.__adobe_cep__) {
      global.__adobe_cep__.removeEventListener(type, listener, obj);
    }
  };

  CSInterface.prototype.dispatchEvent = function (event) {
    if (!global.__adobe_cep__) return;
    if (typeof event.data === "object") {
      event.data = JSON.stringify(event.data);
    }
    global.__adobe_cep__.dispatchEvent(event);
  };

  CSInterface.prototype.closeExtension = function () {
    if (global.__adobe_cep__) {
      global.__adobe_cep__.closeExtension();
    }
  };

  global.SystemPath = SystemPath;
  global.CSEvent = CSEvent;
  global.CSInterface = CSInterface;
})(window);
