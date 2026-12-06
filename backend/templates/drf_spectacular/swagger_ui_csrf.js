"use strict";

const swaggerSettings = {{ settings|safe }};
const schemaAuthNames = {{ schema_auth_names|safe }};
let schemaAuthFailed = false;
const plugins = [];

const reloadSchemaOnAuthChange = () => ({
  statePlugins: {
    auth: {
      wrapActions: {
        authorizeOauth2: (original) => (...args) => {
          schemaAuthFailed = false;
          setTimeout(() => ui.specActions.download());
          return original(...args);
        },
        authorize: (original) => (...args) => {
          schemaAuthFailed = false;
          setTimeout(() => ui.specActions.download());
          return original(...args);
        },
        logout: (original) => (...args) => {
          schemaAuthFailed = false;
          setTimeout(() => ui.specActions.download());
          return original(...args);
        },
      },
    },
  },
});

if (schemaAuthNames.length > 0) plugins.push(reloadSchemaOnAuthChange);

const uiInitialized = () => {
  try {
    ui;
    return true;
  } catch {
    return false;
  }
};

const isSchemaUrl = (url) => uiInitialized()
  && url === new URL(ui.getConfigs().url, document.baseURI).href;

const responseInterceptor = (response) => {
  if (!response.ok && isSchemaUrl(response.url)) {
    console.warn(`OpenAPI schema request failed: ${response.status}`);
    if (!schemaAuthFailed) {
      schemaAuthFailed = true;
      setTimeout(() => ui.specActions.download());
    }
  }
  return response;
};

const injectAuthCredentials = (request) => {
  let authorized;
  if (uiInitialized()) {
    const state = ui.getState().get("auth").get("authorized");
    if (state !== undefined && Object.keys(state.toJS()).length > 0) {
      authorized = state.toJS();
    }
  } else if (![undefined, "{}"].includes(localStorage.authorized)) {
    authorized = JSON.parse(localStorage.authorized);
  }
  if (!authorized) return;

  for (const authName of schemaAuthNames) {
    const auth = authorized[authName];
    if (!auth?.schema) continue;
    if (auth.schema.type === "http" && auth.schema.scheme === "bearer") {
      request.headers.Authorization = `Bearer ${auth.value}`;
      return;
    }
    if (auth.schema.type === "http" && auth.schema.scheme === "basic") {
      request.headers.Authorization = `Basic ${btoa(`${auth.value.username}:${auth.value.password}`)}`;
      return;
    }
    if (auth.schema.type === "apiKey" && auth.schema.in === "header") {
      request.headers[auth.schema.name] = auth.value;
      return;
    }
    if (auth.schema.type === "oauth2" && auth.token.token_type === "Bearer") {
      request.headers.Authorization = `Bearer ${auth.token.access_token}`;
      return;
    }
  }
};

const requestInterceptor = async (request) => {
  if (request.loadSpec && schemaAuthNames.length > 0 && !schemaAuthFailed) {
    try {
      injectAuthCredentials(request);
    } catch (error) {
      console.error("Schema authentication injection failed:", error);
    }
  }

  if (request.method && !["GET", "HEAD", "OPTIONS", "TRACE"].includes(request.method.toUpperCase())) {
    request.credentials = "same-origin";
    const response = await fetch("/api/accounts/csrf/", { credentials: "same-origin" });
    if (response.ok) {
      const { csrfToken } = await response.json();
      request.headers["{{ csrf_header_name }}"] = csrfToken;
    }
  }
  return request;
};

const ui = SwaggerUIBundle({
  url: "{{ schema_url|escapejs }}",
  dom_id: "#swagger-ui",
  presets: [SwaggerUIBundle.presets.apis],
  plugins,
  layout: "BaseLayout",
  requestInterceptor,
  responseInterceptor,
  ...swaggerSettings,
});

{% if oauth2_config %}ui.initOAuth({{ oauth2_config|safe }});{% endif %}
