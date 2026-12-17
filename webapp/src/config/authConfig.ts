// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

// Asgardeo OAuth config. Read at runtime from window.config (injected by
// public/config.js) so a single static bundle can serve any environment.
// Same pattern as customer-portal — every WSO2 internal webapp follows this.

declare global {
  interface Window {
    config: {
      ONE_WSO2_AUTH_BASE_URL: string;
      ONE_WSO2_AUTH_CLIENT_ID: string;
      ONE_WSO2_AUTH_SIGN_IN_REDIRECT_URL: string;
      ONE_WSO2_AUTH_SIGN_OUT_REDIRECT_URL: string;
      ONE_WSO2_THEME?: string;
    // Perspective key the app opens on ("me", "people", "finance", ...).
    // Optional — defaults to "me". Deployment-wide, so it must name a
    // perspective every user in the tenant can actually use; see landingConfig.
      // Whether an idle session is signed out automatically. Optional —
      // defaults to false, which is dialog-only: the "still there?" dialog
      // still appears after 25 minutes of inactivity, but ignoring it leaves
      // the session open. Set true to also sign out at the 30-minute deadline,
      // which is what the security checklist (ONEWSO2-R1) wants.
      ONE_WSO2_IDLE_AUTO_SIGN_OUT?: boolean;
      // Base URL for the people-ops-suite people-app backend (the same
      // SERVICE_BASE_URL people-app's own webapp reads). Used to fetch the
      // current user's Employee + EmployeePersonalInfo records on the
      // My profile page. Optional — when absent, the My page still loads
      // but the profile sections show a "not configured" state.
      ONE_WSO2_PEOPLE_BACKEND_URL?: string;
      // Cafeteria menu backend (daily menu, lunch feedback, dinner orders).
      // Optional — when absent the Menu screen shows a not-connected state.
      ONE_WSO2_MENU_BACKEND_URL?: string;
      // Today I Learned backend (til-backend) — company-wide learnings feed.
      // Optional — when absent the Today I Learned screen shows a not-connected state.
      ONE_WSO2_TIL_BACKEND_URL?: string;
      // Amplify API proxy (amplify-api behind the cell edge). Optional — when
      // absent the Amplify screens show a not-connected state.
      ONE_WSO2_AMPLIFY_BACKEND_URL?: string;
      // Base URL for the digiops-hr subscription-app backend (PickMe Commute
      // and LaaS opt-in/opt-out). Optional — when absent the Subscriptions
      // screens show a not-connected state.
      ONE_WSO2_SUBSCRIPTION_BACKEND_URL?: string;
      // Base URL for the digiops-infra email-group-manager backend (Google
      // Groups mailing-list subscriptions). Optional — when absent the Email
      // Groups screen shows a not-connected state.
      ONE_WSO2_EMAIL_GROUPS_BACKEND_URL?: string;
      // Base URL for the Sales (auto-recorded meetings) backend — people-ops-
      // suite's meet-app service, reused unchanged. Optional — when absent the
      // Sales app shows a not-connected state and makes no requests.
      // The key keeps its original "REVOPS" name deliberately -- see salesBackendUrl.
      ONE_WSO2_REVOPS_BACKEND_URL?: string;
      // Base URL for the CadO2 quote tool backend, version segment included.
      // Optional — when absent (and the `cado2` preview flag is on) CadO2's
      // pages show a not-connected state and make no requests.
      ONE_WSO2_CADO2_BACKEND_URL?: string;
      // Base URL for the Swag Store backend, version segment included.
      // Optional — when absent (and the `swagStore` preview flag is on) the
      // store's pages show a not-connected state and make no requests.
      ONE_WSO2_SWAG_STORE_BACKEND_URL?: string;
      // Base URL for the Rewards backend, version segment included. Optional —
      // when absent (and the `rewards` preview flag is on) Rewards' pages show
      // a not-connected state and make no requests.
      ONE_WSO2_REWARDS_BACKEND_URL?: string;
      // Base URL for the Engagement App Backend (Finance → Engagement App and
      // the Engagement App pages under Me), version segment included. Optional —
      // when absent the Engagement App is hidden: no rail entries, no routes
      // and no requests.
      ONE_WSO2_ENGAGEMENT_APP_BACKEND_URL?: string;
      // Base URL for the Procurement backend, version segment included.
      // Optional — when absent Me → Procurement shows a not-connected state
      // and makes no requests.
      ONE_WSO2_PROCUREMENT_BACKEND_URL?: string;
      // Base URL for the Flight Deck backend that serves Smart Search, version
      // segment included. Optional — when absent Sales → Library shows a
      // not-connected state and makes no requests.
      ONE_WSO2_SMART_SEARCH_BACKEND_URL?: string;
      // Base URL for the MEDDPICC backend (digiops-sales echo-backend), which
      // powers the Deals tab and the MEDDPICC column under Sales. Optional —
      // when absent Deals shows a not-connected state and the column is left out.
      ONE_WSO2_ECHO_BACKEND_URL?: string;
      // Base URL for the digiops-hr promotion-app backend. Optional — when
      // absent, ConnectedServices' "Last promotion" row falls back to a
      // "not configured" state and doesn't fire a request.
      ONE_WSO2_PROMOTION_BACKEND_URL?: string;
      // Base URL for the digiops-hr par-app backend. Optional — when
      // absent, the Performance & growth review row falls back to a
      // "not configured" state.
      ONE_WSO2_PAR_BACKEND_URL?: string;
      // OAuth client ID for the Lead Portal's "attach from Google Drive"
      // evidence picker (scope: drive.readonly), used only when the PAR
      // backend doesn't send its own. Optional — when neither is set, the
      // picker button still renders but the token request fails.
      ONE_WSO2_PAR_GOOGLE_OAUTH_CLIENT_ID?: string;
      // Base URL for the digiops-hr banking-app backend. Optional — when
      // absent, the Bank accounts card in Connected apps shows a
      // "not configured" state.
      ONE_WSO2_BANKING_BACKEND_URL?: string;
      // Base URL for the people-ops-suite leave-app backend. Optional —
      // when absent, the People Ops → Leave screens show a
      // "not configured" state. Leave-app has its own /user-info +
      // privileges, distinct from people-app.
      ONE_WSO2_LEAVE_BACKEND_URL?: string;
      // GitHub OAuth for Infra Connect. Optional. Without a client ID and
      // redirect URL, the Infra home page shows "GitHub OAuth is not configured"
      // instead of the Connect button.
      ONE_WSO2_GITHUB_OAUTH?: {
        CLIENT_ID?: string;
        AUTHORIZE_URL?: string;
        REDIRECT_URL?: string;
      };
      // Deprecated; use ONE_WSO2_GITHUB_OAUTH. A nested value, even an empty one,
      // takes precedence.
      ONE_WSO2_GITHUB_OAUTH_CLIENT_ID?: string;
      ONE_WSO2_GITHUB_OAUTH_AUTHORIZE_URL?: string;
      ONE_WSO2_GITHUB_OAUTH_REDIRECT_URL?: string;
      // Base URLs for the three digiops-finance backends surfaced in the
      // Finance perspective. Each is its own service with its own
      // /user-info + role scheme. Optional — when a URL is absent, that
      // app's screens show a "not connected" state instead of firing
      // broken requests.
      ONE_WSO2_OPD_BACKEND_URL?: string; // opd-claims
      ONE_WSO2_CC_EXPENSES_BACKEND_URL?: string; // cc-expenses
      ONE_WSO2_EXPENSE_CLAIMS_BACKEND_URL?: string; // expense-claims
      ONE_WSO2_FINANCE_MASTER_DATA_BACKEND_URL?: string; // finance-master-data
      // Base URL for the digiops-finance due_diligence backend — the Due
      // Diligence app, surfaced under both the Finance and Legal
      // perspectives. Same optional/"not connected" contract as the three
      // above.
      ONE_WSO2_DUE_DILIGENCE_BACKEND_URL?: string;
      // Base URL for the grc-tools grc-platform backend — the Security
      // perspective. Optional/"not connected" like the others, but that backend
      // must accept this app's Asgardeo client id as an audience first. Keeps
      // the SOURCE's key name rather than an ONE_WSO2_* one, because those
      // screens are lifted rather than rewritten and a GRC deployment already
      // publishes this exact key. See apiConfig.ts.
      ONE_WSO2_GRC_PLATFORM_BACKEND_URL?: string;
      // Base URL for the grc-tools evidence-app backend — the Evidence
      // Portal, the third app under the Security perspective, lifted
      // alongside GRC Platform above. Optional/"not connected" like the
      // others. See apiConfig.ts's evidencePortalBackendUrl.
      ONE_WSO2_EVIDENCE_PORTAL_BACKEND_URL?: string;
      // Base URL for the standalone Updates Manager service. Optional — when
      // absent, UmtShell shows a not-connected state and makes no UMT requests.
      // Its /update/user-info roles are local to UMT, not People capabilities.
      ONE_WSO2_UMT_BACKEND_URL?: string;
      // Finance MIS's ARR service, which also serves its /user-info. Prefer the
      // *.wso2.com gateway URL over the *.choreoapis.dev one Choreo advertises
      // beside it; the CSP allows both. The version segment is part of the URL and differs by
      // environment: /v1 in production, /v1.0 in staging. MIS's Flash and Admin
      // services have no key here: they serve only the Flash Dashboard, which
      // stays in the MIS app.
      ONE_WSO2_MIS_ARR_BACKEND_URL?: string;
      // Base URL of the leave-app frontend itself (not its backend) —
      // used to deep-link into flows this webapp doesn't replicate, like
      // sabbatical requests. Optional — when absent, that link is hidden.
      ONE_WSO2_LEAVE_WEB_APP_URL?: string;
      // Base URL for the digiops-marketing marketing-ops backend — the
      // Marketing Ops perspective. A Python/FastAPI service (not Ballerina
      // like the others) whose routes live under /api/*. Optional — when
      // absent, MarketingOpsShell shows a "not connected" state.
      ONE_WSO2_MARKETINGOPS_BACKEND_URL?: string;
      // Base URL for the digiops-marketing agenda-organizer backend — the
      // Event Platform screens under Marketing Ops. Its own service: the
      // marketing-ops /api/me decides what the UI shows, and this backend
      // enforces its own roles. Optional — when absent, the Event Platform
      // shell shows a "not connected" state.
      ONE_WSO2_EVENT_PLATFORM_BACKEND_URL?: string;
      // ISAC's own base URL — a separate marketing application, linked to
      // from the top of the Marketing Ops rail and opened in a new tab.
      // Nothing here calls it as an API. Optional — when absent, the rail
      // item is omitted rather than rendered as a dead link.
      ONE_WSO2_MARKETINGOPS_ISAC_URL?: string;
      // Base URL for ISAC's own backend (digiops-marketing
      // agents/wso2-intent-signal-analytics-central), INCLUDING its /api/v1
      // segment — the ISAC screens under Marketing Ops. ISAC's /users/me
      // decides admin or user. Optional — when absent, the ISAC screens show
      // a "not connected" state. Only read while the `isac` preview flag is on.
      ONE_WSO2_ISAC_BACKEND_URL?: string;
      ONE_WSO2_CSM_URL?: string;
      // Addresses of WSO2 tools One WSO2 does not host, keyed by app id (see
      // src/constants/otherApps.ts). Each configured app is linked from its
      // perspective's rail (inside its group, or as an item of its own) and
      // from Ask Novera search, and opened in a new tab.
      // Optional — an app with no http(s) address is left out.
      ONE_WSO2_OTHER_APP_URLS?: Record<string, string>;
      // The Asgardeo groups that may see each of those apps, keyed by app id.
      // Optional — an app with no groups is shown to everyone. See apiConfig.ts.
      ONE_WSO2_OTHER_APP_GROUPS?: Record<string, string[]>;

      // URL of the remoteEntry.js served by the CSM deployment. Optional —
      // when set, /csm renders CSM inside this app. See apiConfig.ts.
      ONE_WSO2_CSM_REMOTE_ENTRY_URL?: string;
      // Base URL for the infra-portal Ballerina backend. Optional — when
      // absent, Infra Portal shows a "not connected" state and makes no
      // requests. Privileges on this service (987 / 762 / 123) are not
      // people-app's.
      ONE_WSO2_INFRA_BACKEND_URL?: string;
      // Base URL for the Product Download Stats API. Optional — when absent,
      // Engineering Overview says it isn't connected and makes no requests.
      // The gateway rewrites the Bearer token into the assertion that API
      // already checks. Read at call time by the engineering feature.
      ONE_WSO2_PRODUCT_DOWNLOAD_STATS_BACKEND_URL?: string;
      // Base URL of the Pardot UI, used to deep-link to an email template
      // after Email Workbench pushes it. Not an API — a link target.
      // Optional; defaults to https://pi.pardot.com, which is correct for
      // every WSO2 environment today.
      ONE_WSO2_PARDOT_BASE_URL?: string;
      // Base URL of the Salesforce Lightning UI, used to deep-link to the
      // record an incoming one collided with from the CRM Upload review
      // queue. Not an API — a link target. Optional; defaults to
      // https://wso2.lightning.force.com, correct for every WSO2
      // environment today. Set it only for a sandbox org.
      ONE_WSO2_SALESFORCE_BASE_URL?: string;
      // Image URL used in the generated email signature. Optional.
      ONE_WSO2_EMAIL_SIGNATURE_LOGO_URL?: string;
      // Path or URL of an HTML file that replaces the built-in email signature
      // layout. Optional; when unset, or when the file can't be loaded, the
      // built-in layout is used.
      ONE_WSO2_EMAIL_SIGNATURE_TEMPLATE_URL?: string;
      // Override for the Asgardeo My Account portal URL that the top-bar
      // "Profile" menu item opens. Only set this on non-standard tenants
      // (self-hosted / custom domain); on Asgardeo Cloud we derive it from
      // ONE_WSO2_AUTH_BASE_URL by swapping the api. subdomain for
      // myaccount. (e.g. api.asgardeo.io/t/wso2 → myaccount.asgardeo.io/t/wso2).
      ONE_WSO2_ASGARDEO_MYACCOUNT_URL?: string;
      // OIDC discovery document URL. Only needed for identity servers that
      // don't follow Asgardeo's URL layout (e.g. ThunderID). When set, the SDK
      // reads every endpoint and the issuer from it instead of guessing them
      // from ONE_WSO2_AUTH_BASE_URL.
      ONE_WSO2_AUTH_WELL_KNOWN_URL?: string;
      // Backend that serves the customer-search endpoint used by the NDA page.
      ONE_WSO2_LEGAL_BACKEND_URL?: string;
      // Novera, WSO2's digital assistant (the agent orchestrator's /chat).
      ONE_WSO2_NOVERA_URL?: string;
      // true: ask Novera over its WebSocket (/chat/ws), falling back to POST /chat.
      ONE_WSO2_NOVERA_WEBSOCKET?: boolean;
      // Novera's WebSocket endpoint when it has its own URL (e.g. a separate wss://
      // gateway endpoint): the endpoint's base, or the full .../chat/ws URL.
      // Absent: derived from ONE_WSO2_NOVERA_URL.
      ONE_WSO2_NOVERA_WS_URL?: string;
      // Features built but not yet released — see @config/previewFeatures.
      // Absent or false hides the feature, so a deployment that says nothing
      // shows nothing. Typed loosely here and narrowed by `PreviewFeature` at
      // the read, so this declaration does not have to be edited for each flag.
      ONE_WSO2_PREVIEW_FEATURES?: Record<string, boolean | undefined>;
    };
  }
}

function readConfig(key: keyof Window["config"]): string {
  const value = window.config?.[key];
  if (typeof value === "string" && value) return value;
  throw new Error(
    `Missing runtime config: window.config.${key}. Populate public/config.js from public/config.js.example.`,
  );
}

const baseUrl = readConfig("ONE_WSO2_AUTH_BASE_URL");

// Derive Asgardeo's hosted My Account portal URL from the tenant base URL.
// Standard Asgardeo Cloud shape: api.asgardeo.io/t/<tenant> → myaccount.asgardeo.io/t/<tenant>.
// Operators can override via ONE_WSO2_ASGARDEO_MYACCOUNT_URL for non-standard deployments.
function deriveMyAccountUrl(base: string): string {
  const override = window.config?.ONE_WSO2_ASGARDEO_MYACCOUNT_URL;
  if (typeof override === "string" && override) return override;
  return base.replace(/(^https?:\/\/)api\./, "$1myaccount.");
}

export const authConfig = {
  baseUrl,
  clientId: readConfig("ONE_WSO2_AUTH_CLIENT_ID"),
  afterSignInUrl: readConfig("ONE_WSO2_AUTH_SIGN_IN_REDIRECT_URL"),
  afterSignOutUrl: readConfig("ONE_WSO2_AUTH_SIGN_OUT_REDIRECT_URL"),
  // Asgardeo's hosted My Account portal — opened from the top-bar profile menu.
  myAccountUrl: deriveMyAccountUrl(baseUrl),
  wellKnownEndpoint: window.config?.ONE_WSO2_AUTH_WELL_KNOWN_URL || undefined,
  // Same scope set as Novera and the leave/menu backends — groups is
  // required for role-based checks in downstream experience APIs.
  scopes: ["openid", "email", "groups", "profile"] as const,
};
