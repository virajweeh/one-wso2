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

// Backend base URLs. Read at runtime from window.config (same pattern as
// authConfig). Empty string = not configured; the calling hook should treat
// that as "backend not available" and render an appropriate state instead
// of firing broken requests.

// A configured base URL ending in "/" produces "//path" on every builder that
// concatenates onto it, and whether that 404s is up to the gateway. Operators
// paste these out of a console, so it happens. Applied only where the value is
// path-like enough to invite it — this was three identical inline copies before
// Finance MIS needed a fourth.
const stripTrailingSlashes = (url: string): string => url.replace(/\/+$/, "");

export const peopleBackendUrl: string =
  window.config?.ONE_WSO2_PEOPLE_BACKEND_URL ?? "";

// Convenience — mirrors the AppConfig.serviceUrls shape used by people-app's
// own webapp so the two apps hit the same endpoints the same way.
export const peopleServiceUrls = {
  userInfo: `${peopleBackendUrl}/user-info`,
  // encodeURIComponent on the id for parity with every sibling builder
  // below — no current employeeId contains a reserved character, but a
  // future one could (and useUpdatePersonalInfo PATCHes through here).
  employee: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}`,
  employeePersonalInfo: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/personal-info`,
  // How a team member is linked to the caller. Lead-only: 403 for anyone not
  // in the caller's chain.
  employeeReportingLine: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/reporting-line`,
  // Vehicles endpoints — keyed on the caller's email (backend enforces
  // employeeEmail === userInfo.email in the JWT). encodeURIComponent so
  // the `@` in the email survives the URL.
  employeeVehicles: (employeeEmail: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeEmail)}/vehicles`,
  employeeVehicle: (employeeEmail: string, vehicleId: number) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeEmail)}/vehicles/${vehicleId}`,
  // Returns the employee's building-access QR as a PNG binary. The backend
  // serves it to admin, Service Desk and QR Export for anyone, to everyone
  // else for themselves, and to a lead for someone in their team.
  employeeQrCode: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/qr-code`,
  // GET. The employment history timeline: every employment period of the
  // person behind this id (a rehire has several), the field-level changes
  // from the audit trail, and approved promotions from HRIS. Self gets a
  // reduced projection — no actionBy, no system rows; admins and a lead
  // reading their own report get both.
  employeeHistory: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/history`,
  // GET (admin, Employee View, Resignation) / POST (admin): changes to General
  // information queued for a later date. `?pendingOnly=true` on the GET.
  scheduledChanges: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/scheduled-changes`,
  // PATCH (admin, Resignation): record or change a resignation — last day in
  // office, final day of employment, reason. An Active or New joiner employee
  // becomes a Marked leaver.
  employeeResignation: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/resignation`,
  // PATCH (admin): change General information and resignation details —
  // only the fields sent are written.
  employeeJobInfo: (employeeId: string) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/job-info`,
  // GET (admin): every employment under a work email — the earlier ones a
  // relocation can carry continuous service from.
  continuousServiceRecords: (workEmail: string) =>
    `${peopleBackendUrl}/continuous-service-records?workEmail=${encodeURIComponent(workEmail)}`,
  // ---- Onboarding (admin) -------------------------------------------------
  //
  // POST: create one employee — the single onboarding wizard.
  employees: `${peopleBackendUrl}/employees`,
  // POST multipart (part "file"): create every employee in a CSV, or none.
  employeesBulk: `${peopleBackendUrl}/employees/bulk`,
  // POST {nicOrPassport}: who the NIC/Passport belongs to, if anyone — a
  // body rather than a query string, so it stays out of URLs and logs.
  returningEmployee: `${peopleBackendUrl}/employees/returning-employee`,
  // POST {epf} → {epfExists}: whether any employee already holds this EPF.
  validateEpf: `${peopleBackendUrl}/employees/validate-epf`,
  // GET: the houses an employee can belong to.
  houses: `${peopleBackendUrl}/houses`,
  // DELETE (admin): cancel one that hasn't been applied.
  scheduledChange: (employeeId: string, changeId: number) =>
    `${peopleBackendUrl}/employees/${encodeURIComponent(employeeId)}/scheduled-changes/${changeId}`,

  // POST, but a READ — filters/sort/pagination are too large for a query
  // string. Consumed with useQuery and the payload in the query key, per the
  // rule documented further down this file. `leadOnly: true` in the body is
  // what scopes the result to the caller's own reporting chain; the caller is
  // resolved server-side from the token, never sent.
  employeesSearch: `${peopleBackendUrl}/employees/search`,

  // Filter option lists. Five take an optional parent id — narrowing has to be
  // a round trip because the records carry no parent reference, so it cannot be
  // derived from lists already held. Omitting the id returns the full list.
  managers: `${peopleBackendUrl}/employees/managers`,
  employmentTypes: `${peopleBackendUrl}/employment-types`,
  businessUnits: `${peopleBackendUrl}/business-units`,
  careerFunctions: `${peopleBackendUrl}/career-functions`,
  // Active attributes for any signed-in caller; `?includeInactive=true` adds
  // the retired ones, admin only.
  leadershipGroups: `${peopleBackendUrl}/leadership-groups`,
  companies: `${peopleBackendUrl}/companies`,
  teams: (businessUnitId?: number) =>
    businessUnitId === undefined
      ? `${peopleBackendUrl}/teams`
      : `${peopleBackendUrl}/teams?buId=${businessUnitId}`,
  subTeams: (teamId?: number) =>
    teamId === undefined
      ? `${peopleBackendUrl}/sub-teams`
      : `${peopleBackendUrl}/sub-teams?teamId=${teamId}`,
  units: (subTeamId?: number) =>
    subTeamId === undefined
      ? `${peopleBackendUrl}/units`
      : `${peopleBackendUrl}/units?subTeamId=${subTeamId}`,
  designations: (careerFunctionId?: number) =>
    careerFunctionId === undefined
      ? `${peopleBackendUrl}/designations`
      : `${peopleBackendUrl}/designations?careerFunctionId=${careerFunctionId}`,
  offices: (companyId?: number) =>
    companyId === undefined
      ? `${peopleBackendUrl}/offices`
      : `${peopleBackendUrl}/offices?companyId=${companyId}`,

  // ---- Master Data: Career Functions and Leadership Attributes ----------
  //
  // GET (admin) with retired ones too, for the screens that manage them; the
  // plain lists above are what pickers offer. POST to the collection URLs
  // creates one, PATCH to these changes one (admin).
  careerFunctionsWithInactive: `${peopleBackendUrl}/career-functions?includeInactive=true`,
  careerFunction: (id: number) => `${peopleBackendUrl}/career-functions/${id}`,
  designationsWithInactive: `${peopleBackendUrl}/designations?includeInactive=true`,
  designation: (id: number) => `${peopleBackendUrl}/designations/${id}`,
  designationsCollection: `${peopleBackendUrl}/designations`,
  // Each with its holder count.
  leadershipGroupsWithInactive: `${peopleBackendUrl}/leadership-groups?includeInactive=true`,
  leadershipGroup: (id: number) => `${peopleBackendUrl}/leadership-groups/${id}`,

  // ---- People Ops reports -------------------------------------------------
  //
  // POST. Streams the FULL filtered dataset back as CSV text (not JSON), so
  // it is read with authedPostText rather than authedPost. Admin, Employee
  // View and Resignation (the backend's canReadAnyEmployee).
  reportsEmployees: `${peopleBackendUrl}/reports/employees/generate`,
  // GET. Every current employee's id/name/email/photo — Active and Marked
  // leaver; the backend filters on employee_status itself, so this never
  // carries anyone who has Left. Open to every signed-in user, not only
  // admins. Backs the head-email pickers in Master Data and the lead names
  // on the profile's General information.
  employeesBasicInfo: `${peopleBackendUrl}/employees/basic-info`,

  // ---- Master Data: org chart entities ------------------------------------
  //
  // Per-entity PATCH targets. The collection URLs above double as the POST
  // targets for creating one — note they are FUNCTIONS taking an optional
  // parent id (My Team's filters cascade); call them with no argument for the
  // full list, which is what these screens want.
  businessUnit: (id: number) => `${peopleBackendUrl}/business-units/${id}`,
  team: (id: number) => `${peopleBackendUrl}/teams/${id}`,
  subTeam: (id: number) => `${peopleBackendUrl}/sub-teams/${id}`,
  unit: (id: number) => `${peopleBackendUrl}/units/${id}`,

  // ---- Org hierarchy ------------------------------------------------------
  //
  // GET. The whole tree in one call: business units → teams → sub teams →
  // units, each node carrying both its entity fields and the fields of the
  // MAPPING that places it under its parent. Admin-only.
  companyOrgStructure: `${peopleBackendUrl}/company-org-structure`,

  // The mapping records themselves — one collection per level. POST creates a
  // placement, PATCH edits that placement's head or active flag.
  //
  // Note what the ids mean: a business-unit-team is created from a business
  // unit id + a team id, but the NEXT level down is created from that
  // mapping's id, not the team's. Placement is per-branch, so a team under
  // two business units has two mapping ids and its own children under each.
  businessUnitTeams: `${peopleBackendUrl}/business-unit-teams`,
  businessUnitTeam: (mappingId: number) =>
    `${peopleBackendUrl}/business-unit-teams/${mappingId}`,
  businessUnitTeamSubTeams: `${peopleBackendUrl}/business-unit-team-sub-teams`,
  businessUnitTeamSubTeam: (mappingId: number) =>
    `${peopleBackendUrl}/business-unit-team-sub-teams/${mappingId}`,
  businessUnitTeamSubTeamUnits: `${peopleBackendUrl}/business-unit-team-sub-team-units`,
  businessUnitTeamSubTeamUnit: (mappingId: number) =>
    `${peopleBackendUrl}/business-unit-team-sub-team-units/${mappingId}`,
};

// Promotion app backend (digiops-hr/apps/promotion). Separate service from
// people-app, so its own base URL. Same Choreo Bearer-token → x-jwt-assertion
// gateway rewrite pattern applies.
export const promotionBackendUrl: string =
  window.config?.ONE_WSO2_PROMOTION_BACKEND_URL ?? "";

// Banking app backend. Same Choreo Bearer-token → x-jwt-assertion gateway
// rewrite; does NOT require x-user-timezone-offset (only par-app +
// promotion-app do).
export const bankingBackendUrl: string =
  window.config?.ONE_WSO2_BANKING_BACKEND_URL ?? "";

export const bankingServiceUrls = {
  // GET /employee/accounts?employeeWorkEmail=<email> — the caller's bank
  // accounts. Backend allows self-lookup for non-admin callers.
  employeeAccounts: (workEmail: string) =>
    `${bankingBackendUrl}/employee/accounts?employeeWorkEmail=${encodeURIComponent(workEmail)}`,
  // GET /employee-privileges — what the caller may do (employee / People Ops
  // admin / Finance admin), decided by the backend from the same roles it
  // enforces, so the frontend keeps no role names of its own.
  employeePrivileges: `${bankingBackendUrl}/employee-privileges`,
  // GET /employee-info?employeeWorkEmail=<email> — the caller's own HR
  // record as the banking backend sees it (its `location` is what the
  // Reimbursement gate and Bank Location options key on). Backend answers
  // only for the caller's own email.
  employeeInfo: (workEmail: string) =>
    `${bankingBackendUrl}/employee-info?employeeWorkEmail=${encodeURIComponent(workEmail)}`,
  // GET /app-config — thresholds + eligibility config. Deployment
  // configuration, not per-employee state.
  appConfig: `${bankingBackendUrl}/app-config`,
  // GET /banks — the lookup list for the edit/add flow's bank autocomplete.
  banks: `${bankingBackendUrl}/banks`,
  // POST /employee/accounts — submits a bank account change request.
  createBankAccountRequest: `${bankingBackendUrl}/employee/accounts`,
  // POST /banks — same route as the GET above; adds a bank to the list.
  createBank: `${bankingBackendUrl}/banks`,
  // PATCH /threshold — updates the Salary or Consultancy monthly cutoff day.
  updateThreshold: `${bankingBackendUrl}/threshold`,
  // GET /employee/accounts?statusArray=REQUESTED&accountTypesArray=SALARY —
  // the Change Requests tab's own admin-wide query: every account still
  // awaiting a People Ops decision. Deliberately omits employeeWorkEmail
  // (unlike employeeAccounts() above) — the backend's own resource check
  // requires an admin role whenever that param is left out, which is what
  // makes this the admin query rather than a self-lookup. Fixed to
  // REQUESTED/SALARY because this tab never shows anything else — the
  // backend's own approve/reject action refuses any non-Salary account.
  pendingSalaryAccounts: `${bankingBackendUrl}/employee/accounts?statusArray=REQUESTED&accountTypesArray=SALARY`,
  // POST /employee/accounts/{accountId}/approve|reject — People-Ops-only,
  // backend-enforced Salary-account-only (service.bal's own accountType
  // check on this same resource).
  accountAction: (accountId: number, action: "approve" | "reject") =>
    `${bankingBackendUrl}/employee/accounts/${accountId}/${action}`,
  // GET /employees — the banking backend's (ONE_WSO2_BANKING_BACKEND_URL)
  // OWN employee directory, not one-wso2's other people-search UIs
  // elsewhere. Backs Employee Operations' employee search.
  // Returns a bare array, not a `{employees: [...]}` wrapper — matches
  // service.bal's own `returns ... entity:Employee[]`.
  employees: `${bankingBackendUrl}/employees`,
  // POST /employee/accounts/{accountId}/deactivate — no body.
  deactivateAccount: (accountId: number) => `${bankingBackendUrl}/employee/accounts/${accountId}/deactivate`,
  // GET /employee/accounts with the Report tab's admin filters — same
  // resource as pendingSalaryAccounts above, generalized to whatever
  // date-range/type/status combination the admin has searched for, and
  // (like pendingSalaryAccounts) never sending employeeWorkEmail, which is
  // what makes this the admin-wide query rather than a self-lookup. Array
  // params repeat the key rather than joining with a comma — Ballerina
  // binds a repeated query param to an array (db:AccountType[]?/
  // db:AccountStatus[]?), not a delimited string. An omitted filter is left
  // out of the query string entirely rather than sent empty, matching the
  // source app's own `getFilteredBankAccounts` query-building.
  reportAccounts: (filters: {
    createdFrom?: string;
    createdTo?: string;
    accountTypesArray: string[];
    statusArray: string[];
  }) => {
    const params = new URLSearchParams();
    if (filters.createdFrom) params.set("createdFrom", filters.createdFrom);
    if (filters.createdTo) params.set("createdTo", filters.createdTo);
    filters.accountTypesArray.forEach((t) => params.append("accountTypesArray", t));
    filters.statusArray.forEach((s) => params.append("statusArray", s));
    const qs = params.toString();
    return `${bankingBackendUrl}/employee/accounts${qs ? `?${qs}` : ""}`;
  },
};

// ---- PAR app backend ---------------------------------------------------------
// Same Choreo gateway rewrite pattern as promotion-app. Also uses x-user-timezone-offset via
// digiopsHeaders().
export const parBackendUrl: string =
  window.config?.ONE_WSO2_PAR_BACKEND_URL ?? "";

// The Lead Portal's evidence-attachment picker (ParLeadReviewPanel.tsx) is
// the only caller. The PAR backend sends its own client ID (parAppConfig
// below); this one is used only when it doesn't.
export const googleOAuthClientId: string =
  window.config?.ONE_WSO2_PAR_GOOGLE_OAUTH_CLIENT_ID ?? "";

export const parServiceUrls = {
  // GET /employees/{workEmail} — par-app's OWN employee record, distinct
  // from people-app's. Carries `leadEmail: string?` — the exact field
  // OngoingCycleView.tsx gates its tab set on (`leadEmail !== null`).
  // Deliberately NOT people-app's `managerEmail`: the two disagreed in
  // practice for at least one real account, so this is fetched from
  // par-app's own backend rather than assumed from a different one's org
  // chart. Self-lookup is allowed (isSelf in service.bal).
  parEmployeeInfo: (workEmail: string) => `${parBackendUrl}/employees/${encodeURIComponent(workEmail)}`,
  // GET /meta/app-config — the settings the web app takes from the PAR
  // deployment (the Drive picker's Google OAuth client ID). Anyone signed in.
  parAppConfig: () => `${parBackendUrl}/meta/app-config`,
  // GET /par-cycles?email=<workEmail>&status=OPEN — returns ParCycle[] for
  // the caller's own active review cycles. Non-lead/non-admin callers can
  // only query their own email.
  parCycles: (workEmail: string, status: "OPEN" | "CLOSED" | "PENDING" = "OPEN") =>
    `${parBackendUrl}/par-cycles?email=${encodeURIComponent(workEmail)}&status=${status}`,
  // GET /par-cycles/{cycleId}/employees/{workEmail}/par-ratings — returns
  // the caller's ParRating record for that cycle (contains
  // parEmployeeStatus / parLeadStatus we use for the chip + copy).
  parRating: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/par-ratings`,
  // GET (the employee, their leads, PAR admins) and PUT (the employee's
  // draft) a cycle's guided self-review; 404 for a cycle without one.
  parSelfReview: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/self-review`,
  // POST — share the saved self-review with the lead. Unsharing is the
  // par-ratings PATCH back to DRAFT.
  parSelfReviewShare: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/self-review/share`,
  // PATCH .../par-ratings/{parRatingId} — save a draft or submit the
  // self-review (parEmployeeStatus: DRAFT | SHARED). Backend enforces which
  // fields the caller may set for their own record — see ParRatingModify.
  parRatingUpdate: (parCycleId: number, workEmail: string, parRatingId: number) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/par-ratings/${parRatingId}`,

  // ---- 360° feedback ---------------------------------------------------------
  //
  // `workEmail` in these four is always the employee BEING reviewed — for
  // "reviewers"/"review-requests" that's the caller themself; for "review" the
  // caller is the reviewer, resolved from the token, so this is the employee
  // whose review they're reading/writing.

  // GET .../reviewers, POST .../reviewers (Par360ReviewRequestCreate) — the
  // people you've asked (or your lead asked, on your behalf) to review you.
  par360Reviewers: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/reviewers`,
  // GET — the requests waiting on YOU as a reviewer, for every employee who
  // asked. `workEmail` here is the caller's own email — see the resource's
  // `email` param, which the backend also accepts as the invoker's identity.
  par360ReviewRequests: (workEmail: string, parCycleId: number) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/review-requests`,
  // GET/PATCH .../review — the caller's own review OF `employeeWorkEmail`.
  par360Review: (parCycleId: number, employeeWorkEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(employeeWorkEmail)}/review`,

  // ---- PAR 2.0 structured 360° ------------------------------------------------
  //
  // GET — the PAR 2.0 forms a cycle uses (SELF_REVIEW, PEER_360); empty for a
  // cycle that keeps the single comment, rating and 360.
  parCycleForms: (parCycleId: number) => `${parBackendUrl}/par-cycles/${parCycleId}/forms`,
  // GET/PUT — the caller's own structured feedback ON `employeeWorkEmail`.
  parReviewForm: (parCycleId: number, employeeWorkEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(employeeWorkEmail)}/review-form`,
  // POST — submit it.
  parReviewFormSubmission: (parCycleId: number, employeeWorkEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(employeeWorkEmail)}/review-form/submission`,
  // GET — every response about an employee with names (their leads, report chain, PAR admins).
  parReviewResponses: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/review-responses`,
  // GET — how many 360° responses the caller has received (asked or offered), only the number.
  parReviewCount: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/review-count`,
  // PUT — the lead's 360° summary of an employee, shared with their comment
  // (the employee's leads and PAR admins).
  parLead360Summary: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/lead-360-summary`,
  // POST (asking may write one) — the AI-suggested 360° summary for the lead to start from.
  parLead360SummarySuggestion: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/lead-360-summary/suggestion`,
  // GET — people to ask for 360° feedback, from the employee's calendar (the
  // employee, their leads and PAR admins).
  parReviewerSuggestions: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/reviewer-suggestions`,
  // GET — PAR admins: the leadership team with the people to ask about each. POST — ask for Leadership 360°
  // feedback on up to 10 of them.
  parLeadership360Requests: (parCycleId: number) => `${parBackendUrl}/par-cycles/${parCycleId}/leadership-360-requests`,
  // GET — a leader's first calendar suggestions for those requests.
  parLeadership360CalendarSuggestions: (parCycleId: number, leaderEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/leadership-360-requests/${encodeURIComponent(leaderEmail)}/calendar-suggestions`,
  // GET — a lead's members' 360° indexes and the team average.
  parReviewIndexes: (parCycleId: number, leadEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/review-indexes?leadEmail=${encodeURIComponent(leadEmail)}`,

  // GET /par-cycles/{cycleId}/participants — the people IN THIS CYCLE (name +
  // email only), leadEmail omitted (par-app's OfferFeedbackView.tsx always
  // passes `leadEmail: null`, i.e. every participant, not one lead's team).
  // Backs "Voluntary Feedback"'s picker — offering a review to someone who
  // never asked has no existing request row to search against. NOT the same
  // as GET /meta/employees, which is org-wide and not scoped to this cycle.
  // `currentOnly` leaves out people who have left since the cycle was created
  // (the pickers for asking or giving feedback); Admin View lists them all.
  par360Participants: (parCycleId: number, currentOnly = false) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/participants${currentOnly ? "?current=true" : ""}`,

  // ---- Lead Portal -------------------------------------------------------------
  //
  // GET .../teams?leadEmail= — every team this lead owns (a lead can have
  // more than one). `leadEmail` is a query param, not a path segment, so
  // the backend can also resolve it from the token when self-querying.
  parTeams: (parCycleId: number, leadEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/teams?leadEmail=${encodeURIComponent(leadEmail)}`,
  // GET .../teams/{teamId} — one team's roster (ParTeamDetails.details).
  parTeamDetails: (parCycleId: number, parTeamId: number) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/teams/${parTeamId}`,
  // GET .../special-rating-groups-quota?leadEmail= — SpecialRatingAllocationView's
  // own fetchQuotaGroupRatings. Non-admin callers may only pass their own
  // email (enforced server-side); leadEmail stays a required param here
  // since the Lead Portal never omits it (that's the admin-only "everyone"
  // view, out of scope for this portal).
  parSpecialRatingAllocations: (parCycleId: number, leadEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/special-rating-groups-quota?leadEmail=${encodeURIComponent(leadEmail)}`,
  // GET .../reports?leadEmail= — EmployeeReportView.tsx's own
  // fetchDirectAndIndirectReports. Returns both direct and indirect reports;
  // the Additional Reports tab keeps only the indirect ones.
  parAdditionalReports: (parCycleId: number, leadEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/reports?leadEmail=${encodeURIComponent(leadEmail)}`,
  // GET .../report-levels?leadEmail= — ReportChainView.tsx's own
  // fetchDirectEmployeePars. One drill-down level: the direct reports of
  // whichever email is passed, not always the caller's own.
  parReportLevels: (parCycleId: number, leadEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/report-levels?leadEmail=${encodeURIComponent(leadEmail)}`,
  // GET /employees?leadEmail= — EmployeeReportView.tsx's own
  // fetchEntityEmployees. Org-chart direct reports, not PAR-cycle-scoped.
  parLeadEmployees: (leadEmail: string) => `${parBackendUrl}/employees?leadEmail=${encodeURIComponent(leadEmail)}`,
  // GET /par-cycles?status=CLOSED, no email — EmployeeHistoryView.tsx's own
  // fetchClosedParCycles: every closed cycle org-wide, gated only on the
  // caller being a lead in the active cycle (or admin), not scoped to their
  // own participation the way parCycles(email, "CLOSED") above is.
  parAllClosedCycles: () => `${parBackendUrl}/par-cycles?status=CLOSED`,
  // GET .../employees/{email}/reviews — every review ABOUT that employee
  // (reviewer, rating, comment, status), regardless of who's asking, as
  // opposed to par360Review (the caller's OWN review of someone else).
  parEmployeeReviews: (parCycleId: number, employeeEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(employeeEmail)}/reviews`,
  // GET /legacy-par-history/{employeeEmail} — pre-migration PeopleHR export
  // data. 360 feedback is server-side stripped when the caller IS the
  // employee (self-view); a lead viewing a report's history gets it intact.
  parLegacyHistory: (employeeEmail: string) =>
    `${parBackendUrl}/legacy-par-history/${encodeURIComponent(employeeEmail)}`,

  // ---- Admin Portal -------------------------------------------------------------
  //
  // Admin-gated server-side already (invokerDetails.isAdmin) — same backend
  // as above, no separate deployment. Org-wide variants just drop the
  // scoping param the Lead Portal builders require.

  parCyclesByStatus: (status: "PENDING_QUOTA" | "OPEN" | "PENDING" | "CLOSED") =>
    `${parBackendUrl}/par-cycles?status=${status}`,
  parCycleCreate: () => `${parBackendUrl}/par-cycles`,
  // Same resource edits cycle settings and drives OPEN/CLOSED transitions.
  parCycleModify: (parCycleId: number) => `${parBackendUrl}/par-cycles/${parCycleId}`,
  parGlobalConfig: () => `${parBackendUrl}/meta/configurations`,
  parDepartments: () => `${parBackendUrl}/meta/departments`,
  parAdminTeams: (parCycleId: number) => `${parBackendUrl}/par-cycles/${parCycleId}/teams`,
  parAdminSpecialRatingGroups: (parCycleId: number) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/special-rating-groups`,
  // GET returns SpecialRatingAllocation[] — reuse ParSpecialRatingAllocation,
  // not ParSpecialRatingQuotaWithName (that one's POST-only, see types.ts).
  parAdminQuotaGroups: (parCycleId: number) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/special-rating-groups-quota`,
  parRejectedReviews: (parCycleId: number) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/rejected-reviews`,
  parAllRatings: (parCycleId: number) => `${parBackendUrl}/par-cycles/${parCycleId}/par-ratings`,
  parSyncEmployee: (parCycleId: number, workEmail: string) =>
    `${parBackendUrl}/par-cycles/${parCycleId}/employees/${encodeURIComponent(workEmail)}/sync`,
  // Restoring a rejected review reuses par360Review's PATCH above, called
  // here on the reviewee's behalf by an admin — no separate endpoint.
  // PATCH .../reminders/schedule-{employee|360}-reminders — no body; PAR
  // admins only. "360" reminds every reviewer in the open cycle who hasn't
  // submitted the 360° feedback asked of them.
  parBulkReminder: (kind: "employee" | "360") =>
    `${parBackendUrl}/reminders/schedule-${kind}-reminders`,
  // GET every distinct legacy (pre-par-app) cycle, org-wide — the History
  // tab's merged cycle list, admin-gated the same way as the per-employee
  // legacy endpoint above.
  legacyParHistoryCycles: () => `${parBackendUrl}/legacy-par-history-cycles`,
  // GET every employee's legacy row for one cycle name — the History tab's
  // legacy drill-down. summary=true skips the two JSON-aggregated
  // (questions, 360 feedback) fields per row -- the decrypted overall
  // employee/lead comments are still returned either way, since the
  // roster's own completion counts rely on them. The roster/grouping view
  // only needs names/scores, not full submitted answers, for every
  // participant in the cycle; a specific opened record is fetched
  // separately, in full, via parLegacyHistory below. The cycle name goes in
  // the query string, not the path: a "/" in it (e.g. "2016 Quarterly Review
  // - Q3/Q4") becomes %2F in a path, which the production gateway answers
  // with a 307 redirect instead of passing on.
  legacyParHistoryCyclesParticipants: (cycleName: string, summary = false) =>
    `${parBackendUrl}/legacy-par-history-cycles/participants?cycleName=${encodeURIComponent(cycleName)}${summary ? "&summary=true" : ""}`,

  // ---- Leadership 360° ------------------------------------------------------
  //
  // The leader a respondent writes about goes in the request body of the
  // drafts/submissions calls, never the URL, so gateway access logs don't
  // record who gave feedback on whom.
  leadership360CurrentSurvey: () => `${parBackendUrl}/leadership-360/current-survey`,
  leadership360Leaders: () => `${parBackendUrl}/leadership-360/leaders`,
  // GET: every survey, newest first (anyone).
  leadership360Surveys: () => `${parBackendUrl}/leadership-360/surveys`,
  leadership360Survey: (surveyId: number) => `${parBackendUrl}/leadership-360/surveys/${surveyId}`,
  leadership360MyFeedback: (surveyId: number) => `${parBackendUrl}/leadership-360/surveys/${surveyId}/my-feedback`,
  leadership360Drafts: (surveyId: number) => `${parBackendUrl}/leadership-360/surveys/${surveyId}/drafts`,
  leadership360Submissions: (surveyId: number) => `${parBackendUrl}/leadership-360/surveys/${surveyId}/submissions`,
  // The leaders whose results the caller may see from one view: SELF (the
  // caller themself), REPORTS (leaders reporting to the caller) or ALL
  // (every leader, PAR admins only).
  leadership360Results: (surveyId: number, view: "SELF" | "REPORTS" | "ALL") =>
    `${parBackendUrl}/leadership-360/surveys/${surveyId}/results?view=${view}`,
  leadership360Summary: (surveyId: number, view: "SELF" | "REPORTS" | "ALL", leaderEmail: string) =>
    `${parBackendUrl}/leadership-360/surveys/${surveyId}/summary?view=${view}&leaderEmail=${encodeURIComponent(leaderEmail)}`,
};

// Leave app backend (people-ops-suite/apps/leave-app). Its own service
// with its own /user-info + privilege scheme (LEAD=879, not people-app's
// 993). Same Choreo Bearer → x-jwt-assertion gateway rewrite; no
// x-user-timezone-offset needed.
export const leaveBackendUrl: string =
  window.config?.ONE_WSO2_LEAVE_BACKEND_URL ?? "";

export const leaveServiceUrls = {
  userInfo: `${leaveBackendUrl}/user-info`,
  appConfigs: `${leaveBackendUrl}/app-configs`,
  leaves: `${leaveBackendUrl}/leaves`,
  leave: (id: number) => `${leaveBackendUrl}/leaves/${id}`,
  // action = "approve" | "reject" (sabbatical and Other Authorized)
  leaveAction: (id: number, action: "approve" | "reject") =>
    `${leaveBackendUrl}/leaves/${id}/${action}`,
  // France sick leave: multipart POST that carries the sick note.
  sickLeave: `${leaveBackendUrl}/leaves/sick-leave`,
  sickNote: (id: number) => `${leaveBackendUrl}/leaves/${id}/sick-note`,
  sickNotes: (startDate: string, endDate: string) =>
    `${leaveBackendUrl}/sick-notes?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
  employees: `${leaveBackendUrl}/employees`,
  // `years` maps to the repeated ?years= query the leave app sends. Omitting
  // it lets the backend pick its own period, which is what the congés-payés
  // leave year needs; France additionally asks for the calendar year so the
  // RTT row reads from that record (leaveService.ts:239-253).
  leaveEntitlement: (email: string, years?: number[]) => {
    const base = `${leaveBackendUrl}/employees/${encodeURIComponent(email)}/leave-entitlement`;
    if (!years || years.length === 0) return base;
    const qs = years.map((y) => `years=${encodeURIComponent(String(y))}`).join("&");
    return `${base}?${qs}`;
  },
};

export function isLeaveBackendConfigured(): boolean {
  return Boolean(leaveBackendUrl);
}

// The leave-app frontend itself (not its backend) — for deep-linking into
// flows this webapp doesn't replicate. Empty string = not configured; the
// caller should hide the link rather than render a broken relative URL.
export const leaveWebAppUrl: string =
  window.config?.ONE_WSO2_LEAVE_WEB_APP_URL ?? "";

export function isLeaveWebAppConfigured(): boolean {
  return Boolean(leaveWebAppUrl);
}

export const leaveAppUrls = {
  applySabbatical: `${leaveWebAppUrl}/apply/sabbatical`,
  approveSabbatical: `${leaveWebAppUrl}/approve/sabbatical`,
};

// ---- digiops-finance backends ---------------------------------------------
//
// The three finance apps (opd-claims, cc-expenses, expense-claims) are
// separate Ballerina services, each with its own base URL, its own
// /user-info + role scheme, and the same Choreo Bearer → x-jwt-assertion
// gateway rewrite. Receipts are raw-binary endpoints (not multipart), so
// the receipt helpers post the file bytes directly. Empty string = not
// configured; the FinanceShell renders a "not connected" state.

// OPD (outpatient medical) claims — opd-claims/backend.
export const opdBackendUrl: string =
  window.config?.ONE_WSO2_OPD_BACKEND_URL ?? "";

export function isOpdBackendConfigured(): boolean {
  return Boolean(opdBackendUrl);
}

export const opdServiceUrls = {
  userInfo: `${opdBackendUrl}/user-info`,
  appData: `${opdBackendUrl}/app-data`,
  // Finance-only: the whole analytics screen in one request.
  dashboardSummary: `${opdBackendUrl}/dashboard-summary`,
  searchClaims: `${opdBackendUrl}/search-claims`,
  claims: `${opdBackendUrl}/claims`,
  claimDrafts: `${opdBackendUrl}/claim-drafts`,
  claimStatus: (claimId: string) =>
    `${opdBackendUrl}/claims/${encodeURIComponent(claimId)}/status`,
  claimTransactions: (claimId: string) =>
    `${opdBackendUrl}/claims/${encodeURIComponent(claimId)}/transactions`,
  employees: `${opdBackendUrl}/employees`,
  // Raw-binary receipt endpoints. Upload is keyed on the caller's email.
  receiptUpload: (email: string) =>
    `${opdBackendUrl}/claims/${encodeURIComponent(email)}/transactions/receipts/file`,
  receiptFile: (fileName: string) =>
    `${opdBackendUrl}/claims/transactions/receipts/file/${encodeURIComponent(fileName)}`,
};

// Corporate credit-card expenses — cc-expenses/backend.
export const ccBackendUrl: string =
  window.config?.ONE_WSO2_CC_EXPENSES_BACKEND_URL ?? "";

export function isCcBackendConfigured(): boolean {
  return Boolean(ccBackendUrl);
}

export const ccServiceUrls = {
  userInfo: `${ccBackendUrl}/user-info`,
  creditCards: `${ccBackendUrl}/credit-cards`,
  // PATCH — rename a card. creditCard.ts:94-96.
  creditCardLabel: (id: number, label: string) =>
    `${ccBackendUrl}/credit-cards/${id}?label=${encodeURIComponent(label)}`,
  transactions: (query = "") => `${ccBackendUrl}/transactions${query}`,
  saveDraft: `${ccBackendUrl}/transactions/save-draft`,
  employeeSubmit: `${ccBackendUrl}/transactions/employee-submit`,
  saveEdit: `${ccBackendUrl}/transactions/save-edit`,
  leadApprove: `${ccBackendUrl}/transactions/lead-approve`,
  financeApprove: `${ccBackendUrl}/transactions/finance-approve`,
  processStatement: (bankCode: string, fileName: string) =>
    `${ccBackendUrl}/transactions/process-statement?bankCode=${encodeURIComponent(bankCode)}&statementFileName=${encodeURIComponent(fileName)}`,
  uploadTransactions: (bankCode: string, fileName: string) =>
    `${ccBackendUrl}/transactions?bankCode=${encodeURIComponent(bankCode)}&statementFileName=${encodeURIComponent(fileName)}`,
  // Dashboard analytics — config.ts:52-54.
  transactionSummary: `${ccBackendUrl}/transactions/new-transaction-summary`,
  submittedByCategory: `${ccBackendUrl}/transactions/submitted-transaction-summary`,
  cardHolderCompliance: `${ccBackendUrl}/transactions/card-holder-compliance-summary`,
  // Admin view's "Group by: Card Lead" — the same backlog rolled up under the lead
  // each card is mapped to in the credit card master data. Finance only, enforced
  // server-side.
  cardLeadCompliance: `${ccBackendUrl}/transactions/card-lead-compliance-summary`,
  // POST — emails one card lead the unsubmitted backlog of the card holders they
  // approve for, copying the caller. Takes only the lead and the date range: the
  // backend reads the figures itself at send time, so a reminder never carries what
  // this page last fetched. Finance only, enforced server-side.
  cardLeadReminder: `${ccBackendUrl}/transactions/card-lead-reminder`,
  // Lead view: every lead's approval backlog, and one lead's team within it.
  leadApprovalSummary: `${ccBackendUrl}/transactions/lead-approval-summary`,
  leadTeamCardHolders: `${ccBackendUrl}/transactions/lead-team-card-holder-summary`,
  leadTeamUnsubmittedSummary: `${ccBackendUrl}/transactions/lead-team-unsubmitted-summary`,
  expenseTypes: `${ccBackendUrl}/configurations/expense-types`,
  subRegions: `${ccBackendUrl}/configurations/sub-regions`,
  productAndBusinessUnits: `${ccBackendUrl}/configurations/product-and-business-units`,
  jobNumbers: `${ccBackendUrl}/travels/job-numbers`,
  // One travel job's engagement details, its product/business unit and the
  // funding sources it is charged against — userMenus.ts:244-252.
  jobNumberDetails: (jobNumber: string) =>
    `${ccBackendUrl}/travels/${encodeURIComponent(jobNumber)}`,
  // Autofill rules: GET the caller's / POST one, and GET / PATCH / DELETE one.
  taggingRules: `${ccBackendUrl}/tagging-rules`,
  taggingRule: (id: number) => `${ccBackendUrl}/tagging-rules/${id}`,
  // GET base64 attachment / DELETE it.
  attachment: (id: number, attachmentType: string) =>
    `${ccBackendUrl}/transactions/${id}/attachments?attachmentType=${encodeURIComponent(attachmentType)}`,
  // PUT raw file bytes — note the backend's (misspelled) `fileExtenstion` query param.
  attachmentUpload: (id: number, fileExtension: string, attachmentType: string) =>
    `${ccBackendUrl}/transactions/${id}/attachments?fileExtenstion=${encodeURIComponent(fileExtension)}&attachmentType=${encodeURIComponent(attachmentType)}`,
};

// Out-of-pocket expense claims — expense-claims/backend.
export const expenseBackendUrl: string =
  window.config?.ONE_WSO2_EXPENSE_CLAIMS_BACKEND_URL ?? "";

export function isExpenseBackendConfigured(): boolean {
  return Boolean(expenseBackendUrl);
}

export const expenseServiceUrls = {
  appData: `${expenseBackendUrl}/app-data`,
  searchClaims: `${expenseBackendUrl}/search-claims`,
  claims: `${expenseBackendUrl}/claims`,
  claimDrafts: `${expenseBackendUrl}/claim-drafts`,
  claimStatus: (claimId: string) =>
    `${expenseBackendUrl}/claims/${encodeURIComponent(claimId)}/status`,
  claimTransactions: (claimId: string) =>
    `${expenseBackendUrl}/claims/${encodeURIComponent(claimId)}/transactions`,
  employees: `${expenseBackendUrl}/employees`,
  expenseTypes: (travelJobNumber?: string) =>
    `${expenseBackendUrl}/user-configurations/expense-types${travelJobNumber ? `?travelJobNumber=${encodeURIComponent(travelJobNumber)}` : ""
    }`,
  exchangeRates: (baseCode: string, date: string) =>
    `${expenseBackendUrl}/currencies/${encodeURIComponent(baseCode)}/rates/${encodeURIComponent(date)}`,
  receiptUpload: (email: string) =>
    `${expenseBackendUrl}/claims/${encodeURIComponent(email)}/transactions/receipts/file`,
  receiptFile: (fileName: string) =>
    `${expenseBackendUrl}/claims/transactions/receipts/file/${encodeURIComponent(fileName)}`,
  // The dashboard's two reference lists + its one report. `/expense-types`
  // here is a DIFFERENT resource from `expenseTypes()` above — that one is
  // `/user-configurations/expense-types`, scoped by travel job; this is the
  // plain, unscoped list the dashboard's category filter and CSV need.
  subsidiaries: `${expenseBackendUrl}/subsidiaries`,
  dashboardExpenseTypes: `${expenseBackendUrl}/expense-types`,
  claimsReport: `${expenseBackendUrl}/claims-report`,
};

// Finance master data — ONE_WSO2_FINANCE_MASTER_DATA_BACKEND_URL.
//
// Reference data the other finance apps are keyed against: subsidiaries,
// departments, expense types and corporate credit cards. Every screen is a
// CRUD table, so the four collections below each take GET (list) / POST
// (create) / PATCH /{id} / DELETE /{id}.
export const financeMasterDataBackendUrl: string =
  window.config?.ONE_WSO2_FINANCE_MASTER_DATA_BACKEND_URL ?? "";

export function isFinanceMasterDataBackendConfigured(): boolean {
  return Boolean(financeMasterDataBackendUrl);
}

export const financeMasterDataServiceUrls = {
  userInfo: `${financeMasterDataBackendUrl}/user-info`,
  // The five collections, keyed by path segment, so the item helpers below
  // can serve every tab off one shared builder.
  collection: (name: string) => `${financeMasterDataBackendUrl}/${name}`,
  item: (name: string, id: number) =>
    `${financeMasterDataBackendUrl}/${name}/${encodeURIComponent(String(id))}`,
  // Expense types are the one table fetched through a POST filter rather than
  // a plain GET.
  searchExpenseTypes: `${financeMasterDataBackendUrl}/search-expense-types`,
  // Dropdown/autocomplete sources for the forms and the expense-type filters.
  glCodes: `${financeMasterDataBackendUrl}/gl-codes`,
  employeeEmails: `${financeMasterDataBackendUrl}/employees/email`,
  expenseTypeAutocomplete: `${financeMasterDataBackendUrl}/expense-types/autocomplete-values`,
  countries: `${financeMasterDataBackendUrl}/countries`,
  // Invoice cost types served by ONE_WSO2_FINANCE_MASTER_DATA_BACKEND_URL.
  invoiceCostTypes: `${financeMasterDataBackendUrl}/invoice-cost-types`,
  // The mappings are read through a POST filter like expense types, and for
  // the same reason: the filter carries several engagement codes at once and
  // the page is asked for by size and offset.
  searchInvoiceAccountMappings: `${financeMasterDataBackendUrl}/invoice-account-mappings/search`,
  invoiceAccountMappingAutocomplete:
    `${financeMasterDataBackendUrl}/invoice-account-mappings/autocomplete-values`,
};

// ---- Updates Manager backend ---------------------------------------------
//
// Reuses the standalone Updates Manager service without changing its route
// layout. Identity and dashboard statistics live below `/update`, while the
// shared metadata endpoint remains at the service root. Keep that split when
// adding endpoints; prefixing `/meta` with `/update` returns the wrong route.
//
// `/update/user-info` returns UMT's own numeric roles (444/555/666). They are
// interpreted by useUmtGate and must not be mixed with the People backend's
// app-wide capabilities.
//
// Empty string = not configured; UmtShell renders the connection state and
// prevents its feature children from mounting. Trailing slashes are stripped
// because every endpoint below adds its own leading slash.
export const umtBackendUrl: string = (
  window.config?.ONE_WSO2_UMT_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isUmtBackendConfigured(): boolean {
  return Boolean(umtBackendUrl);
}

export const umtServiceUrls = {
  // GET — caller identity and UMT-local roles; this is the perspective gate.
  userInfo: `${umtBackendUrl}/update/user-info`,
  // GET — products, versions, issue types, lifecycles and user emails shared
  // by the update workflows. This endpoint deliberately sits outside /update.
  meta: `${umtBackendUrl}/meta`,
  // GET — the environment's Update Manager documentation link, as `{ url }`.
  documentation: `${umtBackendUrl}/update/documentation`,
  // GET — aggregate update lifecycle and release-chunk build counts.
  updatesStats: `${umtBackendUrl}/update/stats`,
  // GET — Statistics page's monthly stacked-bar chart data, one endpoint per
  // breakdown; "all" has no per-series split.
  platformStats: `${umtBackendUrl}/update/platform-stats`,
  platformStatsProductWise: `${umtBackendUrl}/update/platform-stats/product-wise`,
  platformStatsVersionWise: `${umtBackendUrl}/update/platform-stats/version-wise`,
  platformStatsUpdateOrigin: `${umtBackendUrl}/update/platform-stats/update-origin`,
  platformStatsUpdateLifecycle: `${umtBackendUrl}/update/platform-stats/update-lifecycle`,
  platformStatsExtendedSupport: `${umtBackendUrl}/update/platform-stats/extended-support`,
  // POST — filtered, server-paginated update summaries.
  updatesSearch: `${umtBackendUrl}/update/search`,
  // GET — every update in one lifecycle state, unpaginated. Distinct from the
  // paginated search above: callers that have to reason about a whole
  // lifecycle state at once (is this product already in UAT?) cannot do it
  // from one page of results.
  updatesByLifecycleState: (lifecycleState: string) =>
    `${umtBackendUrl}/update?lifecycleState=${encodeURIComponent(lifecycleState)}`,
  // POST — creates a new update (and, for a hotfix, a second cloned entity).
  createUpdate: `${umtBackendUrl}/update`,
  // GET — one update by its numeric id.
  update: (id: string | number) => `${umtBackendUrl}/update/${encodeURIComponent(id)}`,
  // GET — existence/format check for one advisory id, used while typing in
  // the Security Advisory step's Add modal. Saving the resulting list back
  // reuses the plain `update(id)` PUT above — no dedicated save endpoint.
  validateSecurityAdvisory: (advisoryId: string) =>
    `${umtBackendUrl}/update/validate-security-advisory/${encodeURIComponent(advisoryId)}`,
  // PUT — updates the worst-case estimate independently from general fields.
  updateWorstCaseEstimate: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/worstCaseEstimate`,
  // GET — audit trail for worst-case estimate changes.
  updateWorstCaseEstimateLog: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/worstCaseEstimate/log`,
  // GET — lifecycle state transition audit trail for an update.
  updateLifecycleStateLog: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/lifecycleState/log`,
  // Branch inspection and creation endpoints used by the update Branch tab.
  updateBranches: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/branch`,
  createUpdateBranch: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/updateBranch`,
  createHotfixBranch: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/hotfixBranch`,
  componentMaxUpdateLevel: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/componentMaxUpdateLevel`,
  // GET — supplementary data displayed in the update View tab.
  updateDependencies: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/dependency`,
  updatePullRequestAnalysis: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/pullRequestAnalysis`,
  // POST — starts a PR analysis. With `promote`, the backend then moves the
  // update to PRAnalyzed and runs its product analysis.
  startPullRequestAnalysis: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/pullRequestAnalysis?promote=true`,
  // POST (multipart) — uploads one manually-added file for PR analysis.
  updatePullRequestAnalysisFile: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/pullRequestAnalysis/file`,
  updateProductAnalysis: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/productAnalysis`,
  // PUT — replaces an update's product list (distinct from product-analysis
  // results, which live at updateProductAnalysis above).
  updateProducts: (id: string | number) => `${umtBackendUrl}/update/${encodeURIComponent(id)}/products`,
  // GET — the admin-only Product Management screen's base product catalog,
  // distinct from the per-update product lists above.
  baseProducts: `${umtBackendUrl}/update/base-product`,
  // POST — adds a base product (name/version/lead+ED email/FTP connection details).
  createBaseProduct: `${umtBackendUrl}/update/product`,
  // PUT — deprecates an existing base product by name+version.
  deprecateBaseProduct: `${umtBackendUrl}/update/product/deprecate`,
  // PUT — per-product description/instruction update (each product's Test PR,
  // ignore reason and Helm Chart Tag travel back unchanged, so saving
  // descriptions doesn't clear them), distinct from updateProducts's
  // whole-list replace above.
  updateProductsDetails: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/products/details`,
  // GET/PUT — per-product manual test-result review for the Testing step.
  // PUT accepts exactly one product per call.
  updateIntegrationTestStaging: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/integrationTest/staging`,
  // POST (null body) — starts one product's automated staging test run again.
  updateIntegrationTestStagingRetrigger: (id: string | number, productName: string, baseVersion: string) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/integrationTest/staging/${encodeURIComponent(productName)}/${encodeURIComponent(baseVersion)}/retrigger`,
  updateHotfixInfo: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/hotfixInfo`,
  // GET — the hotfix's Jenkins integration-test status ({ buildStatus });
  // 400 "Jenkins job is not triggered" until a run has been started.
  updateHotfixJenkinsJobStatus: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/hotfixJenkinsJobStatus`,
  // POST — starts the hotfix's Jenkins integration-test run.
  updateHotfixJenkinsJobTrigger: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/jenkinsJob/trigger`,
  // POST { reason } — releases a hotfix from TestingEnvironmentCreated. The
  // reason is required, and only a lead or admin may release, while the
  // integration tests haven't passed.
  updateReleaseHotfix: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/releaseHotfix`,
  // POST subscribes the caller; DELETE removes the caller's subscription.
  updateSubscription: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/subscribe`,
  // POST — moves an update to OnHold with a reason, from the View tab's
  // action row (Development/PRAnalyzed/ProductAnalyzed only).
  updateOnHold: (id: string | number) => `${umtBackendUrl}/update/${encodeURIComponent(id)}/onHold`,
  // POST — records a "Duplicate" relationship between two updates, from the
  // View tab's "Mark as Duplicate" action.
  updateDependency: `${umtBackendUrl}/update/dependency`,
  // POST — replaces an update's whole Public GitHub Issues list.
  updateIssues: (id: string | number) => `${umtBackendUrl}/update/${encodeURIComponent(id)}/issue`,
  // POST — replaces an update's whole Public Pull Requests list.
  updatePublicPullRequests: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/publicPullRequest`,
  // POST — replaces an update's whole Integration Test Pull Requests list.
  updateTestPullRequests: (id: string | number) =>
    `${umtBackendUrl}/update/${encodeURIComponent(id)}/testPullRequest`,
  // POST (with a raw `number[]` of update ids as the body, not an object)
  // creates a new release chunk. Lists are read through releaseChunksPage.
  releaseChunks: `${umtBackendUrl}/update/releaseChunk`,
  // GET — one page of release chunks, newest first. Without `states` the
  // backend lists the pending (not yet released) chunks; `states=released`
  // lists the released ones. `page` is 0-based, the way the grid counts it;
  // the backend's is 1-based, so it is sent as `page + 1`.
  releaseChunksPage: (options: { states?: string; page: number; pageSize: number }) => {
    const params = new URLSearchParams();
    if (options.states) params.set("states", options.states);
    params.set("page", String(options.page + 1));
    params.set("pageSize", String(options.pageSize));
    return `${umtBackendUrl}/update/releaseChunk${query(params)}`;
  },
  // GET — one chunk's lifecycle status (created/releasing/releasingFailed/
  // releasingDockerFailed/retriggering) and per-update-level detail.
  releaseChunk: (id: string | number) => `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}`,
  // GET — per-update-level build/TG-build status plus the chunk's overall CST
  // build status.
  releaseChunkBuildStatus: (id: string | number) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/buildStatus`,
  // GET — per-product docker build statuses, shown in the Build Information
  // dialog.
  releaseChunkDockerBuildStatus: (id: string | number) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/docker-build-statuses`,
  // POST (null body) — retriggers one product/version/channel's build.
  releaseChunkTriggerProductBuild: (
    id: string | number,
    productName: string,
    productVersion: string,
    channel: string,
  ) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/${encodeURIComponent(productName)}/${encodeURIComponent(productVersion)}/${encodeURIComponent(channel)}/triggerBuild`,
  // POST (null body) — retriggers one product/version/channel's TG build.
  releaseChunkTriggerTgBuild: (
    id: string | number,
    productName: string,
    productVersion: string,
    channel: string,
  ) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/${encodeURIComponent(productName)}/${encodeURIComponent(productVersion)}/${encodeURIComponent(channel)}/triggerTGBuild`,
  // POST (null body) — triggers every build for the whole chunk ("Run test
  // builds").
  releaseChunkTriggerBuilds: (id: string | number) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/triggerBuilds`,
  // POST (null body) — retriggers the chunk's CST build. The backend refuses
  // it while the previous CST build is still pending or in progress.
  releaseChunkRetriggerCstBuild: (id: string | number) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/retriggerCSTBuild`,
  // POST (null body) — retriggers failed docker builds for the chunk.
  releaseChunkRetriggerDockerBuild: (id: string | number) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/retriggerDockerBuild`,
  // POST — releases the chunk with a required, non-blank release message.
  releaseChunkRelease: (id: string | number) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/release`,
  // POST (null body) — sends the chunk's build-status email.
  releaseChunkEmail: (id: string | number) =>
    `${umtBackendUrl}/update/releaseChunk/${encodeURIComponent(id)}/email`,
};

// ---- marketing-ops backend -------------------------------------------------
//
// The Marketing Ops backend (digiops-marketing/agents/marketing-ops) is a
// Python/FastAPI service — the first non-Ballerina backend this app talks to —
// and it stays exactly as it is: this perspective is a frontend migration only.
//
// Two things differ from every sibling above, both worth knowing before adding
// an endpoint:
//
//  1. Its routes are namespaced under `/api/*`, and the Choreo proxy PRESERVES
//     that prefix, so every URL here carries it. Verified 2026-08-17 against
//     staging: `/api/me` → 200, `/me` → 404.
//  2. It authenticates purely from the gateway's `x-jwt-assertion` header and
//     never inspects the Asgardeo token itself, so the standard authedGet /
//     authedPost helpers work unmodified — no per-backend header quirk like
//     par-app's `x-user-timezone-offset`.
//
// A router with no root route 404s on its own prefix (`/api/settings` and
// `/api/events` both do) — always name the sub-path.
//
// Empty string = not configured; MarketingOpsShell renders a "not connected"
// state rather than firing broken requests.
// Trailing slashes stripped, because every builder below concatenates "/api/..."
// onto this — a configured value ending in "/" produced "//api/..." on all 52 of
// them, and whether that 404s depends on the gateway.
export const marketingOpsBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_MARKETINGOPS_BACKEND_URL ?? "",
);

export function isMarketingOpsBackendConfigured(): boolean {
  return Boolean(marketingOpsBackendUrl);
}

export const marketingOpsServiceUrls = {
  // GET /api/me — identity + the authorization decision. Authenticated but
  // NOT gated: an authenticated non-member still gets a 200 with
  // `authorized: false`, which is what lets the SPA render an honest
  // "you don't have access" state instead of a bare 403.
  me: `${marketingOpsBackendUrl}/api/me`,
  // ---- settings: the admin-maintained dropdown values the utilities run on ----
  //
  // Reads return the FULL lists (including disabled values, ids and sort order).
  // Consumers filter to enabled-only themselves; the admin panels need the rest.
  //
  // Writes are PUT with the COMPLETE `{ entries: [...] }` array — a replace, not
  // a patch. That's the backend's contract and it's the right one: these are
  // ordered lists where the order is meaningful, so there's no coherent partial
  // update. It also means a stale client can't silently drop a value another
  // admin just added — it overwrites with what it last read, which the panel's
  // review-before-save dialog makes visible.
  settingsUtm: `${marketingOpsBackendUrl}/api/settings/utm`,
  settingsAssetName: `${marketingOpsBackendUrl}/api/settings/asset-name`,
  settingsUtmParameter: (parameter: string) =>
    `${marketingOpsBackendUrl}/api/settings/utm/${encodeURIComponent(parameter)}`,
  settingsAssetNameField: (assetType: string, field: string) =>
    `${marketingOpsBackendUrl}/api/settings/asset-name/${encodeURIComponent(assetType)}/${encodeURIComponent(field)}`,
  // GET /api/access-map — admin-only. Which Asgardeo group each capability
  // requires, for THIS environment. Diagnostic only: never derive a gate from
  // it client-side, because the group names carry an environment suffix
  // (`-stg`) that differs per deployment. Gate on `/api/me`.capabilities.
  accessMap: `${marketingOpsBackendUrl}/api/access-map`,
  // ---- ad campaigns → analytics ---------------------------------------------
  //
  // Note these are POSTs even though they are READS. Each `/run` endpoint takes
  // a report config in the body and computes the answer live from Google Ads /
  // LinkedIn / Salesforce; nothing is persisted and nothing changes server-side.
  // They're POSTs only because the config is too large and structured to be a
  // query string. Consumers should therefore treat them as queries (useQuery
  // with a POST queryFn), not mutations — see useAdAnalytics.
  //
  // ⚠️ `/roi/run` and `/linkedin-roi/run` can answer **HTTP 200 with
  // `status: "failed"`** and the reason in `error_message`. A 200 is not
  // sufficient to conclude success.
  adAnalyticsRoiOptions: `${marketingOpsBackendUrl}/api/ad-campaigns/analytics/roi/options`,
  adAnalyticsRoiRun: `${marketingOpsBackendUrl}/api/ad-campaigns/analytics/roi/run`,
  adAnalyticsLinkedInRoiRun: `${marketingOpsBackendUrl}/api/ad-campaigns/analytics/linkedin-roi/run`,
  adAnalyticsDashboardRun: `${marketingOpsBackendUrl}/api/ad-campaigns/analytics/dashboard/run`,

  // ---- ad campaigns → benchmark grading --------------------------------------
  //
  // POST /api/ad-campaigns/benchmark-grading/run — returns raw per-campaign lines
  // (spend, impressions, clicks, LinkedIn objective/format/form metrics, etc.) for
  // the requested date window. Grading is computed entirely client-side from the
  // returned lines; nothing is stored. The body is { window: DateWindow }. The
  // endpoint is a POST-as-read for the same reason as the analytics siblings above.
  benchmarkGradingRun: `${marketingOpsBackendUrl}/api/ad-campaigns/benchmark-grading/run`,

  // ---- ad campaigns → campaign tracker ---------------------------------------
  //
  // The weekly operating rhythm for every live campaign: Register/Budget Pacing
  // are live reads of Google Ads/LinkedIn (via the Marketing Entity Service)
  // plus a thin persisted overlay (the four Register override fields; manual
  // Budget Pacing rows); Weekly Log rows are fully persisted server-side. See
  // useCampaignTracker.ts for how each endpoint is used.
  campaignTrackerRegister: (platform: "google_ads" | "linkedin", includeInactive: boolean) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/register?platform=${platform}${
      includeInactive ? "&include_inactive=true" : ""
    }`,
  campaignTrackerRegisterOverride: (campaignId: string, platform: "google_ads" | "linkedin") =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/register/${encodeURIComponent(campaignId)}?platform=${platform}`,
  campaignTrackerBudgetPacing: (platform: "google_ads" | "linkedin") =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/budget-pacing?platform=${platform}`,
  campaignTrackerBudgetPacingManual: `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/budget-pacing/manual`,
  campaignTrackerBudgetPacingManualRow: (id: string) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/budget-pacing/manual/${encodeURIComponent(id)}`,
  campaignTrackerWeeklyLog: (days: number, includeUnlogged: boolean) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/weekly-log?days=${days}${
      includeUnlogged ? "&include_unlogged=true" : ""
    }`,
  // Bare collection URL (no query string) — POST to create a manual entry.
  campaignTrackerWeeklyLogCreate: `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/weekly-log`,
  campaignTrackerWeeklyLogGroup: (groupId: string) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/weekly-log/${encodeURIComponent(groupId)}`,
  campaignTrackerWeeklyLogEntries: (groupId: string) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/weekly-log/${encodeURIComponent(groupId)}/entries`,
  campaignTrackerWeeklyLogEntry: (groupId: string, entryId: string) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/weekly-log/${encodeURIComponent(groupId)}/entries/${encodeURIComponent(entryId)}`,
  campaignTrackerLinkedinRefresh: `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/linkedin-refresh`,
  // ---- ad campaigns → Budget Sync (read-only) --------------------------------
  //
  // Synced runs from the Google Sheets budget connector add-on, plus the
  // unfiltered per-campaign real-spend read the Pacing sub-tab joins against
  // them. `month` on pacing-lines is 0-indexed.
  budgetSyncRuns: (year?: number, limit = 25) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/budget-sync/runs?limit=${limit}${year ? `&year=${year}` : ""}`,
  budgetSyncRun: (runId: string) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/budget-sync/runs/${encodeURIComponent(runId)}`,
  campaignTrackerPacingLines: (
    platform: "google_ads" | "linkedin",
    year: number,
    month: number,
    day: number,
  ) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/campaign-tracker/pacing-lines?platform=${platform}&year=${year}&month=${month}&day=${day}`,
  // ---- ad campaigns → BU ownership registry ----------------------------------
  //
  // Owner name/email + which BU they currently own, with full append-only
  // history. Reads are open to anyone with Ad Campaigns access; writes require
  // admin (enforced server-side — see the backend's `require_admin`).
  ownershipOwners: `${marketingOpsBackendUrl}/api/ad-campaigns/ownership/owners`,
  ownershipBuCurrent: `${marketingOpsBackendUrl}/api/ad-campaigns/ownership/bu-ownership/current`,
  ownershipBuHistory: (bu?: string) =>
    `${marketingOpsBackendUrl}/api/ad-campaigns/ownership/bu-ownership/history${bu ? `?bu=${encodeURIComponent(bu)}` : ""}`,
  ownershipBuAssign: `${marketingOpsBackendUrl}/api/ad-campaigns/ownership/bu-ownership`,

  // ---- design studio ----------------------------------------------------------
  //
  // The shared, DB-backed background-image library the Post Builder canvas editor
  // draws from. Images are uploaded once and shared across users; content is
  // immutable once uploaded (only name/description can change — see
  // designStudioBackgroundImage below), so the thumbnail/full-image GETs are safe
  // to cache forever client-side (see fetchBackgroundThumbnail/fetchBackgroundImage
  // in useDesignStudio.ts).
  //
  // Thumbnail/image return BINARY, not JSON — same reason as
  // emailWorkbenchTemplateThumbnail above: fetch as a blob with the Authorization
  // header (see @features/finance/util/financeReceipts for the established pattern).
  designStudioBackgroundImages: `${marketingOpsBackendUrl}/api/design-studio/background-images`,
  designStudioBackgroundImage: (id: string) =>
    `${marketingOpsBackendUrl}/api/design-studio/background-images/${encodeURIComponent(id)}`,
  designStudioBackgroundImageThumbnail: (id: string) =>
    `${marketingOpsBackendUrl}/api/design-studio/background-images/${encodeURIComponent(id)}/thumbnail`,
  designStudioBackgroundImageFile: (id: string) =>
    `${marketingOpsBackendUrl}/api/design-studio/background-images/${encodeURIComponent(id)}/image`,

  // ---- email workbench -------------------------------------------------------
  //
  // The template library (approved HTML + thumbnail), per-user drafts, the
  // Advanced editor's block catalog, and the Pardot send defaults.
  //
  // Two things differ from every other builder here:
  //  - `emailWorkbenchTemplateThumbnail` returns an IMAGE, not JSON. It needs the
  //    Authorization header like everything else, so it can't be an <img src>;
  //    fetch it as a blob (see fetchWithReauth in @api/http and the precedent in
  //    @features/finance/util/financeReceipts).
  //  - `emailWorkbenchStructure` is the one AI-backed endpoint in the whole
  //    Marketing Ops migration — it maps a plain-text draft onto a template's
  //    block structure. Everything else in this perspective is deterministic.
  emailWorkbenchTemplates: `${marketingOpsBackendUrl}/api/email-workbench/templates`,
  emailWorkbenchTemplate: (id: string) =>
    `${marketingOpsBackendUrl}/api/email-workbench/templates/${encodeURIComponent(id)}`,
  emailWorkbenchTemplateThumbnail: (id: string, version?: string) =>
    `${marketingOpsBackendUrl}/api/email-workbench/templates/${encodeURIComponent(id)}/thumbnail${version ? `?v=${encodeURIComponent(version)}` : ""
    }`,
  emailWorkbenchCategories: `${marketingOpsBackendUrl}/api/email-workbench/categories`,
  emailWorkbenchDrafts: `${marketingOpsBackendUrl}/api/email-workbench/drafts`,
  emailWorkbenchDraft: (id: string) =>
    `${marketingOpsBackendUrl}/api/email-workbench/drafts/${encodeURIComponent(id)}`,
  // Create the template in Pardot (draft → Completed).
  emailWorkbenchDraftPush: (id: string) =>
    `${marketingOpsBackendUrl}/api/email-workbench/drafts/${encodeURIComponent(id)}/push`,
  // Update an already-pushed Pardot template. 409 if the draft was never pushed.
  emailWorkbenchDraftUpdatePardot: (id: string) =>
    `${marketingOpsBackendUrl}/api/email-workbench/drafts/${encodeURIComponent(id)}/update-pardot`,
  emailWorkbenchBlocks: `${marketingOpsBackendUrl}/api/email-workbench/blocks`,
  emailWorkbenchBlock: (id: string) =>
    `${marketingOpsBackendUrl}/api/email-workbench/blocks/${encodeURIComponent(id)}`,
  emailWorkbenchSettings: `${marketingOpsBackendUrl}/api/email-workbench/settings`,
  emailWorkbenchStructure: `${marketingOpsBackendUrl}/api/email-workbench/structure`,

  // ---- events ------------------------------------------------------------------
  //
  // Note how SMALL this surface is relative to the feature. Validation, scoring,
  // deriving and every accept/reject run in the BROWSER (see events/rules/), so the
  // backend is asked for four things only: reference lists, the model's opinion on
  // values our rules couldn't resolve, storage, and the review workflow.
  //
  // `save` is a whole-payload PUT on a debounce — never on the path of an individual
  // edit. One blob per submission.
  //
  // The two export endpoints return BINARY (a CSV, or every tab zipped server-side),
  // so they need the blob path rather than authedGet — see events/lib/download.ts.
  eventsSubmissions: `${marketingOpsBackendUrl}/api/events/submissions`,
  eventsSubmission: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}`,
  eventsSubmissionPayload: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/payload`,
  eventsSubmissionSuggest: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/suggest`,
  eventsSubmissionTitles: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/titles`,
  eventsSubmissionSubmit: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/submit`,
  eventsCampaign: (campaignId: string) =>
    `${marketingOpsBackendUrl}/api/events/campaigns/${encodeURIComponent(campaignId)}`,
  eventsSubmissionReview: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/review`,
  eventsSubmissionEscalate: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/escalate`,
  eventsSubmissionWithdraw: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/withdraw`,
  // Pushing an approved list to Salesforce: how it went (GET) and Retry (POST). The
  // review routes are the admin's view of any list.
  eventsSubmissionPush: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/push`,
  eventsReviewPush: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/push`,
  // The leads the last push couldn't put in Salesforce, with the reason for each (CSV).
  eventsSubmissionPushFailed: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/push/failed.csv`,
  eventsReviewPushFailed: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/push/failed.csv`,
  eventsSubmissionComments: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/submissions/${encodeURIComponent(id)}/comments`,
  eventsEventNames: (q: string) =>
    `${marketingOpsBackendUrl}/api/events/event-names?q=${encodeURIComponent(q)}`,
  eventsReference: `${marketingOpsBackendUrl}/api/events/reference`,
  // Countries and states, a copy of Salesforce's: freshness (open) and Sync now (admin).
  eventsGeography: `${marketingOpsBackendUrl}/api/events/geography`,
  eventsGeographySync: `${marketingOpsBackendUrl}/api/events/geography/sync`,
  // Pick list columns copied from Salesforce (Industry): status (open) and Sync (admin).
  eventsPicklists: `${marketingOpsBackendUrl}/api/events/picklists`,
  eventsPicklistsSync: `${marketingOpsBackendUrl}/api/events/picklists/sync`,
  eventsTouchSources: `${marketingOpsBackendUrl}/api/events/touch-sources`,
  // Job titles taken as not English, and marking one as English (both admin).
  eventsFlaggedTitles: (q: string) =>
    `${marketingOpsBackendUrl}/api/events/titles/flagged${q ? `?q=${encodeURIComponent(q)}` : ""}`,
  eventsMarkTitleEnglish: `${marketingOpsBackendUrl}/api/events/titles/mark-english`,
  eventsFields: `${marketingOpsBackendUrl}/api/events/fields`,
  eventsFieldsForTab: (tab: string) =>
    `${marketingOpsBackendUrl}/api/events/fields/${encodeURIComponent(tab)}`,
  eventsStatuses: (includeDisabled = false) =>
    `${marketingOpsBackendUrl}/api/events/statuses${includeDisabled ? "?include_disabled=true" : ""}`,
  eventsStatus: (name: string) =>
    `${marketingOpsBackendUrl}/api/events/statuses/${encodeURIComponent(name)}`,
  eventsStatusOrder: `${marketingOpsBackendUrl}/api/events/statuses/order`,
  eventsStatusDuplicate: (source: string) =>
    `${marketingOpsBackendUrl}/api/events/statuses/${encodeURIComponent(source)}/duplicate`,
  // Submission emails — admin only, reading included.
  eventsNotifications: `${marketingOpsBackendUrl}/api/events/notifications`,
  eventsNotificationsTest: `${marketingOpsBackendUrl}/api/events/notifications/test`,
  // ---- events: review (gated by the separate `events-review` capability) ----
  eventsReviewQueue: `${marketingOpsBackendUrl}/api/events/review/queue`,
  eventsReviewSubmission: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}`,
  eventsReviewComments: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/comments`,
  eventsReviewApprove: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/approve`,
  eventsReviewReject: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/reject`,
  eventsReviewImported: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/imported`,
  eventsReviewExportTab: (id: string, tab: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/export/${encodeURIComponent(tab)}`,
  eventsReviewExportAll: (id: string) =>
    `${marketingOpsBackendUrl}/api/events/review/submissions/${encodeURIComponent(id)}/export`,
  // ---- events: lead import --------------------------------------------------
  // POST — the column-mapping suggestion for one raw lead file: headings and a few sample
  // values in, one mapping entry per template column out. Stateless; the file itself is
  // read and converted in the browser.
  eventsLeadImportSuggest: `${marketingOpsBackendUrl}/api/events/lead-import/suggest`,

  // ---- crm-upload ----------------------------------------------------------------
  //
  // Two schedulers (leads, accounts) ingest enriched records into Salesforce through
  // the Entity Service. Everything here is either a paged list, a trigger, or the
  // resolution of one duplicate — the pipeline itself runs server side on a schedule.
  //
  // The list endpoints all take their filters as query params (page, limit, status,
  // record_type, source_system, search, batch_id, run_id, from_date), so the builders
  // take a ready-made URLSearchParams rather than enumerating a dozen optional
  // arguments each.
  crmUploadRuns: (params?: URLSearchParams) =>
    `${marketingOpsBackendUrl}/api/crm-upload/runs${query(params)}`,
  crmUploadRun: (id: string) =>
    `${marketingOpsBackendUrl}/api/crm-upload/runs/${encodeURIComponent(id)}`,
  crmUploadRecords: (params?: URLSearchParams) =>
    `${marketingOpsBackendUrl}/api/crm-upload/records${query(params)}`,
  // Deleting one ingested record. Hard delete with a required reason — it exists for
  // data-subject erasure requests, and removes the row from this platform only.
  crmUploadRecord: (recordType: "lead" | "account", id: string) =>
    `${marketingOpsBackendUrl}/api/crm-upload/records/${recordType}/${encodeURIComponent(id)}`,
  crmUploadDuplicates: (params?: URLSearchParams) =>
    `${marketingOpsBackendUrl}/api/crm-upload/duplicates${query(params)}`,
  // The Salesforce record an incoming one collided with. A separate call because it
  // reaches the Entity Service rather than this backend's own tables.
  crmUploadDuplicateExisting: (id: string) =>
    `${marketingOpsBackendUrl}/api/crm-upload/duplicates/${encodeURIComponent(id)}/existing`,
  crmUploadDuplicateResolve: (id: string) =>
    `${marketingOpsBackendUrl}/api/crm-upload/duplicates/${encodeURIComponent(id)}/resolve`,
  crmUploadTrigger: (kind: "leads" | "accounts") =>
    `${marketingOpsBackendUrl}/api/crm-upload/triggers/${kind}`,

  // GitHub issues planned as events, content, social posts and emails, read live
  // through the Engineering Entity Service on every call — nothing is cached server
  // side. `from` and `to` are civil dates (YYYY-MM-DD), both included.
  marketingCalendarItems: (from: string, to: string) =>
    `${marketingOpsBackendUrl}/api/marketing-calendar/items?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,

  // The remaining operation root — /api/audit — gets its builders added by the phase
  // that ports it, so this object never lists a URL nothing calls.
};

// The Event Platform backend (digiops-marketing/apps/conference/agenda-organizer)
// — its own service, NOT a router of the Marketing Ops backend above, so it has a
// key of its own. The Marketing Ops gate (/api/me capabilities `eventplatform`
// and `eventplatform-shop`) decides only what the UI offers. It runs in the
// browser and is not the enforcement point: the agenda-organizer checks the
// admin and shop roles itself, on every route, against the token it is sent.
//
// Like Marketing Ops, its routes are namespaced under `/api/*`. Same
// trailing-slash strip, for the same reason.
//
// Empty string = not configured; the Event Platform shell renders a "not
// connected" state rather than firing broken requests.
export const eventPlatformBackendUrl: string = (
  window.config?.ONE_WSO2_EVENT_PLATFORM_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isEventPlatformConfigured(): boolean {
  return Boolean(eventPlatformBackendUrl);
}

// One builder per endpoint the Event Platform calls, checked against the routes
// the ONE_WSO2_EVENT_PLATFORM_BACKEND_URL backend actually registers.
//
// Two naming quirks are the backend's, not typos: some collections sit under
// `/api/event/…` (singular — days, tracks, rooms, room mappings) while their
// items sit at `/api/<thing>/{id}`, and the per-event collections sit under
// `/api/events/{id}/…`. The builders follow the routes as they are.
//
// Every JSON body is bound with DisallowUnknownFields, so the hooks send exactly
// the fields each handler declares — an extra key is a 400, not something the
// server ignores.
export const eventPlatformServiceUrls = {
  // ---- events --------------------------------------------------------------
  //
  // PUT on one event is an UPSERT of its fields AND its full `days` array —
  // that is how days are edited. The standalone day create/update/delete
  // routes exist but no screen calls them, so they have no builder here.
  events: `${eventPlatformBackendUrl}/api/events`,
  event: (id: string) => `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(id)}`,
  // Every event's days, not one event's. The room-mapping tree filters by
  // `configId` client side; there is no server filter.
  days: `${eventPlatformBackendUrl}/api/event/days`,
  exportAgenda: (id: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(id)}/export/agenda`,
  // `roles` is a comma list; the server defaults to `internal,external` when
  // it is absent, so no param is sent rather than an empty one.
  exportSpeakers: (id: string, roles?: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(id)}/export/speakers${query(
      roles ? new URLSearchParams({ roles }) : undefined,
    )}`,

  // ---- tracks, sections, footnotes, topics ---------------------------------
  //
  // Like days, `allTracks` is every event's tracks — used by the room-mapping
  // tree, which groups them under the event's days itself.
  allTracks: `${eventPlatformBackendUrl}/api/event/tracks`,
  dayTracks: (dayId: string) =>
    `${eventPlatformBackendUrl}/api/event/days/${encodeURIComponent(dayId)}/tracks`,
  track: (id: string) => `${eventPlatformBackendUrl}/api/tracks/${encodeURIComponent(id)}`,
  trackSections: (trackId: string) =>
    `${eventPlatformBackendUrl}/api/tracks/${encodeURIComponent(trackId)}/sections`,
  // Keynote sections belong to a day rather than a track, but are edited and
  // deleted through the same `/track-sections/{id}` item route.
  dayKeynoteSections: (dayId: string) =>
    `${eventPlatformBackendUrl}/api/event/days/${encodeURIComponent(dayId)}/keynote-sections`,
  trackSection: (id: string) =>
    `${eventPlatformBackendUrl}/api/track-sections/${encodeURIComponent(id)}`,
  dayFootnotes: (dayId: string) =>
    `${eventPlatformBackendUrl}/api/event/days/${encodeURIComponent(dayId)}/footnotes`,
  footnote: (id: string) => `${eventPlatformBackendUrl}/api/footnotes/${encodeURIComponent(id)}`,
  eventTrackTopics: (eventId: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(eventId)}/track-topics`,
  // PUT only: the backend does not route PATCH here, so a PATCH rename would
  // never save.
  trackTopic: (id: string) =>
    `${eventPlatformBackendUrl}/api/track-topics/${encodeURIComponent(id)}`,

  // ---- sessions and speakers -----------------------------------------------
  //
  // `scheduled=false` requires `configId` (an unscheduled session has no day
  // to scope it by); the hooks always send `configId`, so a palette never
  // lists another event's unscheduled sessions.
  sessions: (filters?: { configId?: string; dayId?: string; scheduled?: boolean }) => {
    const params = new URLSearchParams();
    if (filters?.configId) params.set("configId", filters.configId);
    if (filters?.dayId) params.set("dayId", filters.dayId);
    if (filters?.scheduled !== undefined) params.set("scheduled", String(filters.scheduled));
    return `${eventPlatformBackendUrl}/api/sessions${query(params)}`;
  },
  session: (id: string) => `${eventPlatformBackendUrl}/api/sessions/${encodeURIComponent(id)}`,
  // PUT with all four fields null = unschedule.
  sessionPlacement: (id: string) =>
    `${eventPlatformBackendUrl}/api/sessions/${encodeURIComponent(id)}/placement`,
  sessionArtifacts: (id: string) =>
    `${eventPlatformBackendUrl}/api/sessions/${encodeURIComponent(id)}/artifacts`,
  // The global speaker library, shared by every event. PUT on one speaker
  // replaces its fields; PATCH toggles `visible` and nothing else.
  speakers: `${eventPlatformBackendUrl}/api/speakers`,
  speaker: (id: string) => `${eventPlatformBackendUrl}/api/speakers/${encodeURIComponent(id)}`,

  // ---- rooms and activities ------------------------------------------------
  //
  // The rooms collection is POSTed bare (the event is in the body) but always
  // listed with `configId`: without it the server returns every event's rooms,
  // and room names repeat across events with their own rows and colours.
  rooms: `${eventPlatformBackendUrl}/api/event/rooms`,
  roomsForEvent: (configId: string) =>
    `${eventPlatformBackendUrl}/api/event/rooms${query(new URLSearchParams({ configId }))}`,
  room: (id: string) => `${eventPlatformBackendUrl}/api/rooms/${encodeURIComponent(id)}`,
  // Same split as rooms: read with `configId` in the query, written with it in
  // the body.
  roomMappings: `${eventPlatformBackendUrl}/api/event/room-mappings`,
  roomMappingsForEvent: (configId: string) =>
    `${eventPlatformBackendUrl}/api/event/room-mappings${query(new URLSearchParams({ configId }))}`,
  roomsReapply: `${eventPlatformBackendUrl}/api/event/rooms/reapply`,
  eventActivities: (eventId: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(eventId)}/activities`,
  activity: (id: string) => `${eventPlatformBackendUrl}/api/activities/${encodeURIComponent(id)}`,
  // PUT replaces the activity's whole schedule in one call.
  activityHours: (id: string) =>
    `${eventPlatformBackendUrl}/api/activities/${encodeURIComponent(id)}/hours`,

  // ---- shop (admin or shop role) -------------------------------------------
  //
  // Orders carry shipping PII — keep responses out of logs and error text.
  shopItems: (eventId: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(eventId)}/shop/items`,
  shopItem: (eventId: string, itemId: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(eventId)}/shop/items/${encodeURIComponent(itemId)}`,
  shopOrders: (eventId: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(eventId)}/shop/orders`,
  shopOrderStatus: (eventId: string, orderId: string) =>
    `${eventPlatformBackendUrl}/api/events/${encodeURIComponent(eventId)}/shop/orders/${encodeURIComponent(orderId)}/status`,
};

// `?a=b` when there is anything to append, otherwise nothing — a bare trailing "?"
// is harmless but ends up in query keys and logs, and reads as a bug.
function query(params?: URLSearchParams): string {
  const s = params?.toString();
  return s ? `?${s}` : "";
}

// ---- due-diligence backend -------------------------------------------------
//
// The Due Diligence app (digiops-finance/apps/due_diligence/backend/admin) is a
// Ballerina service, same Choreo Bearer -> x-jwt-assertion gateway rewrite
// pattern as every other digiops-finance backend above. Surfaced under both the
// Finance and Legal perspectives — see DUE_DILIGENCE_APPS in
// @constants/dueDiligenceApps and useDueDiligenceGate.
//
// GET /user-info returns ONLY the caller's computed role names
// (`{ roles: string[] }`) — never their raw Asgardeo group names or their
// email, by design: see UserInfoResponse on the backend. Empty string = not
// configured; DueDiligenceShell renders a "not connected" state rather than
// firing broken requests.
//
// Trailing slashes stripped for the same reason as marketingOpsBackendUrl —
// every builder below concatenates a path onto this.
export const dueDiligenceBackendUrl: string = (
  window.config?.ONE_WSO2_DUE_DILIGENCE_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isDueDiligenceBackendConfigured(): boolean {
  return Boolean(dueDiligenceBackendUrl);
}

// Every builder below is checked directly against the backend's own resource
// function signatures in service.bal (not against the source frontend's
// admin-config.js endpoint-constant table, which in a few places — renew,
// form-status, the trade-reference-vs-partner id shape — turned out to
// disagree with what the backend actually routes).
export const dueDiligenceServiceUrls = {
  // GET — the caller's own due-diligence role names. Authenticated but not
  // gated: an authenticated caller who holds none of the mapped Asgardeo
  // groups still gets a 200 with `roles: []`, which is what lets the UI
  // render an honest "you don't have access" state instead of a bare 403.
  userInfo: `${dueDiligenceBackendUrl}/user-info`,
  // GET — app-wide, non-identity config (currently just the client-facing
  // webapp's base URL, for "Copy Link"). The backend owns this value
  // (its own `clientBaseUrl` configurable) rather than One WSO2 duplicating
  // it in window.config — one source of truth for a URL only the backend's
  // deployment actually knows.
  appConfig: `${dueDiligenceBackendUrl}/app-config`,

  // ---- partners (resellers) -------------------------------------------------
  partners: `${dueDiligenceBackendUrl}/partners`,
  partner: (companyId: string | number) => `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(companyId)}`,
  // PATCH — the same "one partner" resource also carries the "enable trade
  // reference" toggle (PartnerUpdatePayload); there is no separate
  // "/enable-trade-ref" path on the backend despite the source frontend
  // naming a constant that way.
  partnerUpdate: (linkId: string | number) => `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(linkId)}`,
  partnerLink: `${dueDiligenceBackendUrl}/partner/link`,
  // GET ?filled=<bool> — unfilled/filled reseller link data.
  partnerLinksUnfilled: (filled: boolean) => `${dueDiligenceBackendUrl}/partners/links?filled=${filled}`,
  partnerLinkStatus: (linkId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/links/${encodeURIComponent(linkId)}/status`,
  partnerLinkResendEmail: (linkId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/links/${encodeURIComponent(linkId)}/resend-email`,
  // POST — renews by link id alone, NOT nested under a company id.
  partnerLinkRenew: (linkId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/link/${encodeURIComponent(linkId)}/renew`,
  partnerFormStatus: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(companyId)}/form-status`,
  partnerLinkStatusField: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(companyId)}/link-status`,
  partnerQuestions: `${dueDiligenceBackendUrl}/partners/questions`,
  partnerAnswers: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(companyId)}/answers`,
  legalQuestions: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(companyId)}/questions/legal`,
  legalAnswers: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(companyId)}/answers/legal`,
  legalApproval: `${dueDiligenceBackendUrl}/legal-approval`,
  approvalSummary: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(companyId)}/approval-summary`,
  approvalEmail: `${dueDiligenceBackendUrl}/approval-email`,
  specialApprovalEmail: `${dueDiligenceBackendUrl}/special-approval-email`,
  linkExpiry: `${dueDiligenceBackendUrl}/link-expiry`,

  // ---- finance feedback + comments ------------------------------------------
  financeFeedback: `${dueDiligenceBackendUrl}/finance/feedback`,
  // POST — bulk create (a FinanceComments[] body); PATCH — edit ONE, by id.
  financeComments: `${dueDiligenceBackendUrl}/finance/comments`,
  financeComment: (commentId: string | number) =>
    `${dueDiligenceBackendUrl}/finance/comments/${encodeURIComponent(commentId)}`,

  // ---- legal comments + files ------------------------------------------------
  // POST — bulk create (a LegalCommentPayload[] body); PATCH — edit ONE, by id.
  legalComments: `${dueDiligenceBackendUrl}/legal/comments`,
  legalComment: (commentId: string | number) =>
    `${dueDiligenceBackendUrl}/legal/comments/${encodeURIComponent(commentId)}`,

  // ---- credit score -----------------------------------------------------------
  // GET — one partner's items, by id. POST — bulk insert (a CreditScoreItems[]
  // body, no id in the path — the company id travels in the payload).
  creditScoreItemsForPartner: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/credit-score-items/${encodeURIComponent(companyId)}`,
  creditScoreItemsInsert: `${dueDiligenceBackendUrl}/credit-score-items`,
  // PATCH — replace the ratio scale table (a CreditScoreRatios[] body). The
  // CURRENT scales are read from `preferences` below (types:Ratios), not
  // from this path — there is no GET on ratio-scales.
  ratioScales: `${dueDiligenceBackendUrl}/ratio-scales`,

  // ---- files --------------------------------------------------------------
  // GET ?fileExtension=<ext> — by file name.
  file: (fileName: string, fileExtension: string) =>
    `${dueDiligenceBackendUrl}/files/${encodeURIComponent(fileName)}?fileExtension=${encodeURIComponent(fileExtension)}`,
  // POST ?fileExtension=&fileName= (binary body) — keyed by the partner's
  // contact EMAIL, per the backend's own doc comment (not a company id).
  partnerFileUpload: (email: string, fileName: string, fileExtension: string) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(email)}/files` +
    `?fileExtension=${encodeURIComponent(fileExtension)}&fileName=${encodeURIComponent(fileName)}`,
  partnerFileDelete: (email: string, fileName: string) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(email)}/files/${encodeURIComponent(fileName)}`,
  partnerFilesMetadata: (email: string) =>
    `${dueDiligenceBackendUrl}/partners/${encodeURIComponent(email)}/files/metadata`,

  // ---- trade references ------------------------------------------------------
  tradeReferences: `${dueDiligenceBackendUrl}/trade-references`,
  // GET — needs BOTH ids; there is no single-id trade-reference lookup.
  tradeReference: (companyId: string | number, linkId: string | number) =>
    `${dueDiligenceBackendUrl}/trade-references/${encodeURIComponent(companyId)}/${encodeURIComponent(linkId)}`,
  tradeReferenceLinkId: (companyId: string | number) =>
    `${dueDiligenceBackendUrl}/trade-references/${encodeURIComponent(companyId)}/link-id`,
  tradeReferenceQuestions: `${dueDiligenceBackendUrl}/trade-references/info/questions`,
  // PATCH — a fixed path; the link is identified by the TradeRefLink body, not a path segment.
  tradeReferenceFormStatus: `${dueDiligenceBackendUrl}/trade-reference/form-status`,
  // POST — renews by link id alone, NOT nested under a company id.
  tradeReferenceLinkRenew: (linkId: string | number) =>
    `${dueDiligenceBackendUrl}/trade-references/link/${encodeURIComponent(linkId)}/renew`,

  // ---- preferences (admin only) -----------------------------------------------
  // GET returns the current Ratios (including the ratio scale table); see
  // `ratioScales` above for how the table is WRITTEN.
  preferences: `${dueDiligenceBackendUrl}/preferences`,
  // GET / POST (create) share this path; DELETE also uses it, with the
  // email to remove in the request body (types:Email), not a path segment.
  notificationEmails: `${dueDiligenceBackendUrl}/emails`,

  // ---- reference data -----------------------------------------------------
  countries: `${dueDiligenceBackendUrl}/countries`,
};

// Base URL of the Pardot UI, for deep-linking to a template after it's pushed.
// Not an API — a link target. Defaults to Pardot's own host, which is correct for
// every WSO2 environment today; the key exists so a sandbox can point elsewhere.
//
// Trailing slashes are stripped so pardotTemplateUrl() can concatenate safely.
export const pardotBaseUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_PARDOT_BASE_URL ?? "https://pi.pardot.com",
);

export function pardotTemplateUrl(id: number | string): string {
  return `${pardotBaseUrl}/emailTemplate/read/id/${encodeURIComponent(String(id))}`;
}

// Base URL of the Salesforce Lightning UI, for deep-linking to the record an
// incoming one collided with. Not an API — a link target, opened in a new tab from
// the CRM Upload review queue.
//
// Marketing Ops read this from a build-time `VITE_SF_BASE_URL` and rendered a dead
// "#" href when it was unset. One WSO2 resolves backend URLs at runtime, so it moves
// to window.config — and it carries WSO2's own Lightning host as the default, since
// an unset key producing a link that goes nowhere is worse than one that works
// everywhere but a sandbox.
export const salesforceBaseUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_SALESFORCE_BASE_URL ?? "https://wso2.lightning.force.com",
);

export function salesforceRecordUrl(object: "Lead" | "Account" | "Contact", id: string): string {
  return `${salesforceBaseUrl}/lightning/r/${object}/${encodeURIComponent(id)}/view`;
}

// Image used in the generated email signature. Optional; falls back to the default below.
export const emailSignatureLogoUrl: string =
  window.config?.ONE_WSO2_EMAIL_SIGNATURE_LOGO_URL?.trim() ||
  "https://wso2.cachefly.net/wso2/sites/all/image_resources/logos/wso2-orange-logo.png";

// Optional path or URL of an HTML file that replaces the built-in email signature
// layout (for example a file mounted next to config.js, "/email-signature.html").
// Empty means the built-in layout is used.
export const emailSignatureTemplateUrl: string = window.config?.ONE_WSO2_EMAIL_SIGNATURE_TEMPLATE_URL?.trim() ?? "";

// For one person whose signature address isn't their work email's username:
// their work email, and the username their signature's email should use
// (e.g. jdoe2@wso2.com and jdoe). Read from .env at build time, unlike the keys
// above, so the values stay out of this public repo. Vite copies them into the
// bundle, so they are still readable in the browser. Both empty means no override.
export const emailSignatureOverrideWorkEmail: string =
  import.meta.env.ONE_WSO2_EMAIL_SIGNATURE_OVERRIDE_WORK_EMAIL?.trim() ?? "";
export const emailSignatureOverrideEmailUser: string =
  import.meta.env.ONE_WSO2_EMAIL_SIGNATURE_OVERRIDE_EMAIL_USER?.trim() ?? "";

// ISAC — a separate marketing application, not part of this webapp and not a
// Marketing Ops operation. It appears at the top of the Marketing Ops rail as an
// outbound link because that is where the people who use it look for it, not
// because One WSO2 hosts any of it.
//
// Empty string = not configured, and the rail then omits the item entirely rather
// than showing one that goes nowhere. Same contract as leaveWebAppUrl above.
export const isacUrl: string = window.config?.ONE_WSO2_MARKETINGOPS_ISAC_URL ?? "";

export function isIsacConfigured(): boolean {
  return Boolean(isacUrl);
}

// ISAC's backend — the ISAC screens hosted under Marketing Ops (behind the `isac`
// preview flag), as opposed to `isacUrl` above, which only links out to ISAC's
// own frontend.
//
// The base INCLUDES ISAC's /api/v1 segment (environments differ in host and
// path), so every builder below appends the route alone. ISAC's own frontend
// keeps the segment out of its base and adds it per call; that is the one
// difference to remember when porting a call.
//
// Empty string = not configured; IsacShell renders a "not connected" state
// rather than firing broken requests.
export const isacBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_ISAC_BACKEND_URL ?? "",
);

export function isIsacBackendConfigured(): boolean {
  return Boolean(isacBackendUrl);
}

function isacQuery(path: string, params?: URLSearchParams): string {
  const qs = params?.toString();
  return `${isacBackendUrl}${path}${qs ? `?${qs}` : ""}`;
}

// One builder per ISAC endpoint the hosted screens call. ISAC's CORS allows
// GET, POST, PUT and DELETE only — no PATCH — and nothing here needs it.
export const isacServiceUrls = {
  // GET — `{sub, email, name, role: "admin" | "user"}`. Also registers the
  // caller in ISAC on first use, exactly as ISAC's own frontend does.
  me: `${isacBackendUrl}/users/me`,
  // GET — the leads list, one page at a time.
  leadList: (params: URLSearchParams) => isacQuery("/lead-enrichment/status", params),
  // GET — lead counts per stage, for the same filters minus stage and search.
  leadFunnel: (params: URLSearchParams) => isacQuery("/lead-enrichment/funnel", params),
  // GET — the region and source options for the filter bar.
  leadFacets: `${isacBackendUrl}/lead-enrichment/facets`,
  // GET — CSV of every matching lead (not just one page). The file name comes
  // from Content-Disposition; X-Total-Count and X-Export-Truncated say how many
  // matched and whether the file was cut at the server's limit.
  leadExport: (params: URLSearchParams) => isacQuery("/lead-enrichment/export", params),
  // POST {lead_ids} → {run_id, total}: enrich up to 200 leads in the background.
  leadBulkEnrich: `${isacBackendUrl}/lead-enrichment/bulk`,
  // GET — progress of one bulk run, polled until it leaves "running".
  leadBulkEnrichRun: (runId: string) =>
    `${isacBackendUrl}/lead-enrichment/bulk/${encodeURIComponent(runId)}`,
  // POST — looks one lead up at every provider and proposes field values. Spends
  // provider credits, so it is called once per dialog open, never retried.
  leadPreview: (leadId: number) =>
    isacQuery("/lead-enrichment/preview", new URLSearchParams({ lead_id: String(leadId) })),
  // POST {lead_id, selections: [{field, value, source}]} — writes the chosen values.
  leadApply: `${isacBackendUrl}/lead-enrichment/apply`,
  // Ask AI. POST /ask streams server-sent events; the session endpoints hold the
  // conversations; /ask/resolve re-runs a search's saved filters.
  ask: `${isacBackendUrl}/ask`,
  askSessions: `${isacBackendUrl}/ask/sessions`,
  askSession: (id: number) => `${isacBackendUrl}/ask/sessions/${id}`,
  askRating: (sessionId: number, turnId: string) =>
    `${isacBackendUrl}/ask/sessions/${sessionId}/turns/${encodeURIComponent(turnId)}/rating`,
  askResolve: `${isacBackendUrl}/ask/resolve`,
  askEnrichCsv: `${isacBackendUrl}/ask/enrich-csv`,
  askAccountContacts: `${isacBackendUrl}/ask/account-contacts`,
  askDiscoverContacts: `${isacBackendUrl}/ask/account-contacts/discover`,
  dashboard: `${isacBackendUrl}/dashboard`,
  trends: `${isacBackendUrl}/trends/overview`,
  myFollows: `${isacBackendUrl}/users/me/follows`,
  leadDetail: (leadId: number) => `${isacBackendUrl}/lead-enrichment/lead/${leadId}`,
  leadHistory: (leadId: number, params: URLSearchParams) =>
    isacQuery(`/lead-enrichment/lead/${leadId}/history`, params),
  // Salesforce sync of one lead. POST /crm-sync/leads starts a run; GET /crm-sync/{runId}
  // reports it; POST /crm-sync/leads/refresh collects Salesforce's outcome.
  leadSyncState: (leadId: number) => `${isacBackendUrl}/crm-sync/leads/${leadId}`,
  leadSync: `${isacBackendUrl}/crm-sync/leads`,
  leadSyncRefresh: `${isacBackendUrl}/crm-sync/leads/refresh`,
  syncRun: (runId: string) => `${isacBackendUrl}/crm-sync/${encodeURIComponent(runId)}`,
  // GET — region → member countries, and country → states/provinces.
  regionMap: `${isacBackendUrl}/countries/region-map`,
  subdivisions: `${isacBackendUrl}/countries/subdivisions`,
  // Data ingestion. A source is a /sync path segment (sf-leads, g2, …); its run type
  // in /sync/active-runs and /sync/{type}/reset is the same name with underscores.
  sourceState: (source: string) => `${isacBackendUrl}/sync/${source}/state`,
  sourceSync: (source: string) => `${isacBackendUrl}/sync/${source}`,
  sourceFullSync: (source: string) => `${isacBackendUrl}/sync/${source}/full`,
  sourceRun: (source: string, runId: string) =>
    `${isacBackendUrl}/sync/${source}/${encodeURIComponent(runId)}`,
  syncReset: (syncType: string) => `${isacBackendUrl}/sync/${syncType}/reset`,
  // A dry run still re-links; it only reports the domain claims instead of making them.
  relink: (domainDryRun: boolean) =>
    `${isacBackendUrl}/sync/relink-companies${domainDryRun ? "?domain_dry_run=true" : ""}`,
  activeRuns: `${isacBackendUrl}/sync/active-runs`,
  lastCycle: `${isacBackendUrl}/sync/last-cycle`,
  lastLeadCycle: `${isacBackendUrl}/sync/last-lead-cycle`,
  startCycle: `${isacBackendUrl}/sync/cycle`,
  startLeadCycle: `${isacBackendUrl}/sync/lead-cycle`,
  syncSchedule: `${isacBackendUrl}/sync/schedule`,
  // Signal Data: ISAC's raw source tables, each paginated with sort_by/sort_dir and cf_* column filters.
  signals: {
    sfAccounts: (params: URLSearchParams) => isacQuery("/sf-accounts", params),
    certifications: (params: URLSearchParams) => isacQuery("/certifications", params),
    pardotLeads: (params: URLSearchParams) => isacQuery("/pardot-leads", params),
    pardotSnapshots: (params: URLSearchParams) => isacQuery("/pardot-snapshots", params),
    linkedinCampaignGroups: (params: URLSearchParams) => isacQuery("/linkedin/campaign-groups", params),
    linkedinCampaigns: (params: URLSearchParams) => isacQuery("/linkedin/campaigns", params),
    linkedinAds: (params: URLSearchParams) => isacQuery("/linkedin/stats/ads", params),
    linkedinJobTitleStats: (params: URLSearchParams) => isacQuery("/linkedin/stats/job-title", params),
    linkedinCompanyStats: (params: URLSearchParams) => isacQuery("/linkedin/stats/company", params),
    g2Intent: (params: URLSearchParams) => isacQuery("/g2/intent", params),
  },
  linkedinStatCampaigns: `${isacBackendUrl}/linkedin/stats/campaigns`,
  companyList: (params: URLSearchParams) => isacQuery("/companies", params),
  companyCounts: (params: URLSearchParams) => isacQuery("/companies/counts", params),
  companyExport: (params: URLSearchParams) => isacQuery("/companies/export", params),
  companyProfile: (companyId: number) => `${isacBackendUrl}/companies/${companyId}/profile`,
  companyEngagement: (companyId: number, params: URLSearchParams) =>
    isacQuery(`/companies/${companyId}/engagement`, params),
  companyEnrichment: (companyId: number) => `${isacBackendUrl}/company-enrichment/company/${companyId}`,
  companyHistory: (companyId: number, params: URLSearchParams) =>
    isacQuery(`/company-enrichment/company/${companyId}/history`, params),
  // GET reads, POST follows, DELETE unfollows; each answers the follow status.
  companyFollow: (companyId: number) => `${isacBackendUrl}/companies/${companyId}/follow`,
  // Company actions. Previews and discovery are live provider lookups; reveals spend credits.
  companyEnrichPreview: (companyId: number) =>
    isacQuery("/company-enrichment/preview", new URLSearchParams({ company_id: String(companyId) })),
  companyEnrichApply: `${isacBackendUrl}/company-enrichment/apply`,
  companyBulkEnrich: `${isacBackendUrl}/company-enrichment/progressive`,
  companyBulkEnrichRun: (runId: string) =>
    `${isacBackendUrl}/company-enrichment/progressive/${encodeURIComponent(runId)}`,
  companyContacts: (companyId: number) => `${isacBackendUrl}/contact-enrichment/company/${companyId}`,
  contactDiscover: (companyId: number) =>
    isacQuery("/contact-enrichment/discover", new URLSearchParams({ company_id: String(companyId) })),
  contactSave: `${isacBackendUrl}/contact-enrichment/save`,
  contactRevealEstimate: `${isacBackendUrl}/contact-enrichment/reveal/estimate`,
  contactRevealBulk: `${isacBackendUrl}/contact-enrichment/reveal/bulk`,
  companyAdExclusion: (companyId: number) => `${isacBackendUrl}/ad-audiences/companies/${companyId}/exclusion`,
  companySync: `${isacBackendUrl}/crm-sync/accounts`,
  companyReo: (companyId: number) => `${isacBackendUrl}/reo/company/${companyId}`,
  reoLeadPromote: (reoLeadId: number) => `${isacBackendUrl}/reo/leads/${reoLeadId}/promote`,
  reoLeadDismiss: (reoLeadId: number) => `${isacBackendUrl}/reo/leads/${reoLeadId}/dismiss`,
  reoLeads: (params: URLSearchParams) => isacQuery("/reo/leads", params),
  // G2 Intelligence: competitor evaluations, their trend, and G2 signal analytics.
  g2CompetitiveAlerts: (params: URLSearchParams) => isacQuery("/g2/competitive-alerts", params),
  g2CompetitiveTrends: (params: URLSearchParams) => isacQuery("/g2/competitive-trends", params),
  g2SignalsAnalytics: (params: URLSearchParams) => isacQuery("/g2/signals-analytics", params),
  // Advanced Search: ISAC's own data or Apollo's live database.
  prospectFacets: `${isacBackendUrl}/prospect-search/facets`,
  prospectAiParse: `${isacBackendUrl}/prospect-search/ai-parse`,
  prospectCompanies: `${isacBackendUrl}/prospect-search/companies`,
  prospectPeople: `${isacBackendUrl}/prospect-search/people`,
  prospectSaveApolloList: `${isacBackendUrl}/prospect-search/save-apollo-list`,
  prospectImportCompany: `${isacBackendUrl}/prospect-search/import-company`,
  prospectPromotePerson: `${isacBackendUrl}/prospect-search/promote-person`,
  // Admin: data maintenance and the activity log (ISAC refuses these to non-admins).
  leadBackfill: `${isacBackendUrl}/sync/backfill-leads`,
  leadBackfillRunning: `${isacBackendUrl}/sync/backfill-leads/running`,
  leadBackfillRun: (runId: string) => `${isacBackendUrl}/sync/backfill-leads/${encodeURIComponent(runId)}`,
  enrichBackfill: `${isacBackendUrl}/enrichment-backfill/run`,
  enrichBackfillRunning: `${isacBackendUrl}/enrichment-backfill/running`,
  enrichBackfillRun: (runId: string) => `${isacBackendUrl}/enrichment-backfill/${encodeURIComponent(runId)}`,
  enrichBackfillCancel: (runId: string) => `${isacBackendUrl}/enrichment-backfill/${encodeURIComponent(runId)}/cancel`,
  leadSyncBulk: `${isacBackendUrl}/crm-sync/leads/bulk`,
  leadSyncBulkRunning: `${isacBackendUrl}/crm-sync/leads/bulk/running`,
  leadSyncBulkRuns: (params: URLSearchParams) => isacQuery("/crm-sync/leads/bulk/runs", params),
  leadSyncBulkCancel: (runId: string) => `${isacBackendUrl}/crm-sync/leads/bulk/${encodeURIComponent(runId)}/cancel`,
  leadSyncBulkReport: (runId: string, params?: URLSearchParams) =>
    isacQuery(`/crm-sync/leads/bulk/${encodeURIComponent(runId)}/report`, params),
  leadSyncFailed: (params: URLSearchParams) => isacQuery("/crm-sync/leads/failed", params),
  stageAlertsStatus: `${isacBackendUrl}/admin/stage-alerts/status`,
  stageAlertsTestEmail: `${isacBackendUrl}/admin/stage-alerts/test-email`,
  stageAlertsRun: `${isacBackendUrl}/admin/stage-alerts/run`,
  activitySummary: (params: URLSearchParams) => isacQuery("/activity-logs/summary", params),
  activityLogs: (params: URLSearchParams) => isacQuery("/activity-logs", params),
  // GET — Salesforce Industry values with their NAICS prefixes.
  industryMapping: `${isacBackendUrl}/admin/industry-mapping`,
  // GET — NAICS 2022 codes by code prefix or title, with what each resolves to now.
  industryNaics: (q: string) => isacQuery("/admin/industry-mapping/naics", new URLSearchParams({ q })),
  // PUT maps a prefix to an industry (creating or moving it); DELETE unmaps it.
  industryPrefix: (prefix: string) => `${isacBackendUrl}/admin/industry-mapping/prefixes/${encodeURIComponent(prefix)}`,
  upload: (endpoint: string) => `${isacBackendUrl}/upload/${endpoint}`,
  dataImport: (importId: number) => `${isacBackendUrl}/data-imports/${importId}`,
};

// CSM — a separate application this webapp does not host. Its launcher tile
// opens it in a new tab rather than routing anywhere, which is why it needs no
// route of its own and never appears as a landing choice or a favourite: there
// is nothing here to land on.
//
// Empty string = not configured, and the tile then stays in its unbuilt state
// rather than becoming a link to nowhere.
export const legalBackendUrl: string = (
  window.config?.ONE_WSO2_LEGAL_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isLegalBackendConfigured(): boolean {
  return Boolean(legalBackendUrl);
}

export const legalServiceUrls = {
  customerSearch: `${legalBackendUrl}/customer-search`,
  // GET: what the caller may do, e.g. { canSearchSalesforce: true }.
  me: `${legalBackendUrl}/me`,
  // POST records a generated NDA; GET lists them all (Legal team only).
  ndas: `${legalBackendUrl}/ndas`,
};

export const csmUrl: string = window.config?.ONE_WSO2_CSM_URL ?? "";

export function isCsmConfigured(): boolean {
  return Boolean(csmUrl);
}

/**
 * An address that starts with an explicit http:// or https://. Declared before
 * otherAppUrls, whose initializer reads it through toLinkUrl.
 */
const ABSOLUTE_HTTP_URL = /^https?:\/\//i;

/**
 * Addresses of the WSO2 tools One WSO2 links to but does not host, keyed by the
 * app ids in `@constants/otherApps`. Only http(s) addresses are kept; an app with
 * no usable address is left out of the rail. The CSM portal keeps its own
 * setting, `ONE_WSO2_CSM_URL`, which is the "csm" app's address in Customer Success;
 * a `csm` key in `ONE_WSO2_OTHER_APP_URLS` is ignored, so the rail and Ask Novera's
 * CSM entry always use the same address.
 */
export const otherAppUrls: Readonly<Record<string, string>> = readOtherAppUrls({
  ...(typeof window.config?.ONE_WSO2_OTHER_APP_URLS === "object" ? window.config.ONE_WSO2_OTHER_APP_URLS : {}),
  csm: csmUrl,
});

/**
 * Keeps the entries of `configured` whose value is an http(s) URL.
 *
 * @param configured - The raw `ONE_WSO2_OTHER_APP_URLS` value, if any.
 * @returns App id → trimmed URL, for the usable entries only.
 */
export function readOtherAppUrls(configured: unknown): Record<string, string> {
  if (!configured || typeof configured !== "object") return {};
  const urls: Record<string, string> = {};
  for (const [id, value] of Object.entries(configured)) {
    const url = toLinkUrl(value);
    if (url) urls[id] = url;
  }
  return urls;
}

/**
 * The Asgardeo groups that may see each linked app, keyed by the app ids in
 * `@constants/otherApps`. An app listed here is shown only to someone in at
 * least one of its groups (the id_token's `groups` claim); an app not listed
 * is shown to everyone, as before. Presentation only: the app itself still
 * decides who may use it.
 */
export const otherAppGroups: Readonly<Record<string, readonly string[]>> = readOtherAppGroups(
  window.config?.ONE_WSO2_OTHER_APP_GROUPS,
);

/**
 * Keeps the entries of `configured` that name at least one group.
 *
 * @param configured - The raw `ONE_WSO2_OTHER_APP_GROUPS` value, if any.
 * @returns App id → trimmed group names, for the entries that name a group.
 */
export function readOtherAppGroups(configured: unknown): Record<string, readonly string[]> {
  if (!configured || typeof configured !== "object" || Array.isArray(configured)) return {};
  const groups: Record<string, readonly string[]> = {};
  for (const [id, value] of Object.entries(configured)) {
    const list = Array.isArray(value) ? value : [value];
    const names = list.flatMap((name) => (typeof name === "string" && name.trim() ? [name.trim()] : []));
    if (names.length > 0) groups[id] = names;
  }
  return groups;
}

/**
 * A value that can be written into a link: a trimmed http(s) URL, or "" for
 * anything else, including javascript: and data: values. The scheme must be
 * followed by "//": `https:travel.example` parses as a URL, but the browser
 * opens it as a path on One WSO2's own site.
 */
function toLinkUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!ABSOLUTE_HTTP_URL.test(trimmed)) return "";
  try {
    const { protocol } = new URL(trimmed);
    return protocol === "https:" || protocol === "http:" ? trimmed : "";
  } catch {
    return "";
  }
}

// CSM as a microfrontend: the URL of the remoteEntry.js its own deployment
// serves. When set, /csm loads CSM from there and renders it inside this app,
// and "CSM Portal" in Customer Success and in Ask Novera search goes there
// instead of opening ONE_WSO2_CSM_URL in a new tab. That URL is still offered
// as the way out if the remote fails to load.
export const csmRemoteEntryUrl: string = window.config?.ONE_WSO2_CSM_REMOTE_ENTRY_URL ?? "";

export function isCsmRemoteConfigured(): boolean {
  return Boolean(csmRemoteEntryUrl);
}

/** Where CSM is mounted in this app. CSM builds its own links underneath it. */
export const CSM_BASE_PATH = "/csm";

/** The scopes a token exchanged for CSM may carry. CSM can ask for fewer, never more. */
export const CSM_EXCHANGE_SCOPES: readonly string[] = ["openid", "email", "groups", "profile", "roles"];

/**
 * The linked apps (ids in `@constants/otherApps`) that are loaded inside this
 * app, with the path each is mounted at. One of these is opened by routing to
 * its path, not by opening its address in a new tab.
 */
export const otherAppPaths: Readonly<Record<string, string>> = isCsmRemoteConfigured()
  ? { csm: CSM_BASE_PATH }
  : {};

// Infra Portal backend (infra-operations/apps/infra-portal/backend).
// Same Choreo Bearer → x-jwt-assertion rewrite as leave. Empty string =
// not configured; the placeholder (and later InfraShell) must not fire
// requests. Strip trailing slashes so builders do not produce "//user-info".
export const infraBackendUrl: string = (
  window.config?.ONE_WSO2_INFRA_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isInfraBackendConfigured(): boolean {
  return Boolean(infraBackendUrl);
}

export const infraServiceUrls = {
  // GET /user-info — privileges, name, workEmail, githubUsername.
  // Callers not in employee/approver/admin groups get HTTP 403.
  userInfo: `${infraBackendUrl}/user-info`,
  // GET /leads — active functional leads for the creation form.
  leads: `${infraBackendUrl}/leads`,
  // GET /employees — directory used by the CC picker.
  employees: `${infraBackendUrl}/employees`,
  // GET /organizations — active GitHub orgs. Drives visibility, plan, issues, and PR protection.
  organizations: `${infraBackendUrl}/organizations`,
  // GET/PUT/DELETE /organizations/{id} — read, update, or delete one organization.
  organization: (id: number) => `${infraBackendUrl}/organizations/${id}`,
  // PATCH /organizations/{name}/sync-plan — refresh the organization plan from GitHub.
  organizationSyncPlan: (name: string) =>
    `${infraBackendUrl}/organizations/${encodeURIComponent(name)}/sync-plan`,
  // PUT/DELETE /leads/{id} — update or delete one functional lead.
  lead: (id: number) => `${infraBackendUrl}/leads/${id}`,
  // PUT/DELETE /topics/{id} — update or delete one topic.
  topic: (id: number) => `${infraBackendUrl}/topics/${id}`,
  // GET /topics — topic catalog for the creation form.
  topics: `${infraBackendUrl}/topics`,
  // GET /default-teams — teams offered when an admin adds an organization.
  defaultTeams: `${infraBackendUrl}/default-teams`,
  // PUT/DELETE /default-teams/{id} — update or delete one default team.
  defaultTeam: (id: number) => `${infraBackendUrl}/default-teams/${id}`,
  // GET /teams?organization= — internal committer teams for that GitHub org.
  teams: (organization: string) =>
    `${infraBackendUrl}/teams?organization=${encodeURIComponent(organization)}`,
  // GET /repository-requests — repository requests for the caller.
  repositoryRequests: `${infraBackendUrl}/repository-requests`,
  // GET, PATCH /repository-requests/{id} — one creation request, and the edit of a pending one.
  repositoryRequest: (id: number) =>
    `${infraBackendUrl}/repository-requests/${id}`,
  // GET, POST /repository-requests/{id}/comments — comment thread on a creation request.
  repositoryRequestComments: (id: number) =>
    `${infraBackendUrl}/repository-requests/${id}/comments`,
  // PATCH /repository-requests/{id}/approve — approver/admin decision.
  repositoryRequestApprove: (id: number) =>
    `${infraBackendUrl}/repository-requests/${id}/approve`,
  // PATCH /repository-requests/{id}/reject — body: { commentText }.
  repositoryRequestReject: (id: number) =>
    `${infraBackendUrl}/repository-requests/${id}/reject`,
  // POST /github/verify-and-persist-user — verify a GitHub user and persist their information.
  githubVerifyAndPersistUser: `${infraBackendUrl}/github/verify-and-persist-user`,
  // POST /set-default-repository-access — set the default repository access for the caller.
  setDefaultRepositoryAccess: `${infraBackendUrl}/set-default-repository-access`,
  // GET /default-repository-access — get the default repository access for the caller.
  defaultRepositoryAccess: `${infraBackendUrl}/default-repository-access`,
};

const DEFAULT_GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";

const githubOAuth = window.config?.ONE_WSO2_GITHUB_OAUTH;

export const githubOAuthConfig = {
  clientId:
    githubOAuth?.CLIENT_ID ?? window.config?.ONE_WSO2_GITHUB_OAUTH_CLIENT_ID ?? "",
  authorizeUrl:
    (githubOAuth?.AUTHORIZE_URL ?? window.config?.ONE_WSO2_GITHUB_OAUTH_AUTHORIZE_URL) ||
    DEFAULT_GITHUB_AUTHORIZE_URL,
  redirectUrl:
    githubOAuth?.REDIRECT_URL ?? window.config?.ONE_WSO2_GITHUB_OAUTH_REDIRECT_URL ?? "",
  scopes: ["read:user", "user:email"] as const,
};

export function isGitHubOAuthConfigured(): boolean {
  return Boolean(githubOAuthConfig.clientId && githubOAuthConfig.redirectUrl);
}

export const promotionServiceUrls = {
  // GET /employee-info?employeeWorkEmail=<email> — returns the caller's
  // EmployeeInfoWithLead (startDate, jobBand, lastPromotedDate, reportingLead,
  // etc.). Non-lead callers can only query their own email.
  employeeInfo: (workEmail: string) =>
    `${promotionBackendUrl}/employee-info?employeeWorkEmail=${encodeURIComponent(workEmail)}`,
  // GET /promotion/requests?statusArray=APPROVED&employeeEmail=<email> —
  // approved promotion history for the given employee. Backend authorization
  // allows self-lookup for non-admins.
  promotionHistory: (workEmail: string) =>
    `${promotionBackendUrl}/promotion/requests?statusArray=APPROVED&employeeEmail=${encodeURIComponent(workEmail)}`,
  // GET /employee-privileges — the caller's own numeric privilege codes,
  // mapped to a Role[] client-side (features/promotion/api/usePromotionRoles.ts)
  // the same way source's authSlice does. Presentation only — see the
  // PromotionPrivilegesResponse type's own comment.
  employeePrivileges: () => `${promotionBackendUrl}/employee-privileges`,
  // GET /promotion/cycles?statusArray=OPEN|END — every cycle in that status,
  // newest first is NOT guaranteed by the backend, so callers that care
  // (the Lead Portal) take promotionCycles[0] the same way source does.
  promotionCycles: (status: "OPEN" | "END") =>
    `${promotionBackendUrl}/promotion/cycles?statusArray=${status}`,
  // GET /promotion/recommendations — leadEmail/statusArray/promotionCycleId
  // are all optional query params. Shared by the Lead Portal's Pending
  // Requests tab (statusArray=REQUESTED, scoped to the open cycle) and
  // History tab (statusArray=SUBMITTED,DECLINED,EXPIRED, every cycle).
  //
  // Built by hand, not URLSearchParams: statusArray's comma must stay
  // unencoded, or the backend won't split it into individual statuses.
  promotionRecommendations: (params: {
    leadEmail?: string;
    statusArray?: ("REQUESTED" | "SUBMITTED" | "DECLINED" | "EXPIRED")[];
    promotionCycleId?: number;
  }) => {
    const parts: string[] = [];
    if (params.leadEmail) parts.push(`leadEmail=${encodeURIComponent(params.leadEmail)}`);
    if (params.statusArray?.length) parts.push(`statusArray=${params.statusArray.join(",")}`);
    if (params.promotionCycleId !== undefined) parts.push(`promotionCycleId=${params.promotionCycleId}`);
    return `${promotionBackendUrl}/promotion/recommendations?${parts.join("&")}`;
  },
  // PATCH /promotion/recommendations — body is RecommendationUpdateData
  // (id/statement/comment/leadEmail); statement/comment are base64, matching
  // the backend's own rejection of anything else (same encoding par-app's
  // rich-text fields use). Saves a draft; submitting is the separate
  // endpoint below, called after this one succeeds — same two-call sequence
  // source's own submitRecommendation thunk uses.
  promotionRecommendationSave: () => `${promotionBackendUrl}/promotion/recommendations`,
  // GET .../recommendations/{id}/submit — approves the recommendation
  // (moves it to SUBMITTED) and, for a TIME_BASED recommendation, also
  // flips the underlying promotion request to SUBMITTED (or straight to
  // APPROVED if the caller is also a functional lead) as a server-side side
  // effect. 403s past the lead deadline (also enforced client-side).
  promotionRecommendationSubmit: (recommendationId: number) =>
    `${promotionBackendUrl}/promotion/recommendations/${recommendationId}/submit`,
  // GET .../recommendations/{id}/decline?comment=<reason> — reason is
  // required by the backend (a bare GET with no comment 400s).
  promotionRecommendationDecline: (recommendationId: number, comment: string) =>
    `${promotionBackendUrl}/promotion/recommendations/${recommendationId}/decline?comment=${encodeURIComponent(comment)}`,
  // GET /employees?managerEmail=|additionalManagerEmail= — a lead's direct
  // reports (managerEmail) or dotted-line reports (additionalManagerEmail).
  // The Team Promotion History tabs each pass exactly one of the two.
  promotionEmployees: (params: { managerEmail?: string; additionalManagerEmail?: string }) => {
    const qs = new URLSearchParams();
    if (params.managerEmail) qs.set("managerEmail", params.managerEmail);
    if (params.additionalManagerEmail) qs.set("additionalManagerEmail", params.additionalManagerEmail);
    return `${promotionBackendUrl}/employees?${qs.toString()}`;
  },
  // GET /promotion/requests — the Functional Lead Portal's four grids/lists
  // all read this one resource, varying statusArray/type/cycleId.
  // enableBuFilter=true scopes results to the caller's own
  // functionalLeadAccessLevels (business unit/department/team/sub-team) —
  // the backend 403s if the caller holds no such scope at all.
  //
  // Built by hand, not URLSearchParams — same reason as promotionRecommendations
  // above: statusArray's comma must stay unencoded.
  promotionRequests: (params: {
    statusArray?: string[];
    enableBuFilter?: boolean;
    type?: "NORMAL" | "SPECIAL" | "TIME_BASED" | "INDIVIDUAL_CONTRIBUTOR";
    cycleId?: number;
    employeeEmail?: string;
  }) => {
    const parts: string[] = [];
    if (params.statusArray?.length) parts.push(`statusArray=${params.statusArray.join(",")}`);
    if (params.enableBuFilter !== undefined) parts.push(`enableBuFilter=${params.enableBuFilter}`);
    if (params.type) parts.push(`type=${encodeURIComponent(params.type)}`);
    if (params.cycleId !== undefined) parts.push(`cycleId=${params.cycleId}`);
    if (params.employeeEmail) parts.push(`employeeEmail=${encodeURIComponent(params.employeeEmail)}`);
    return `${promotionBackendUrl}/promotion/requests?${parts.join("&")}`;
  },
  // GET .../requests/{id}/approve|reject?from=functional_lead|promotion_board
  // — shared by the Functional Lead and (not yet ported) Promotion Board
  // portals; `from` decides both the authorization check and which status
  // the request lands in (service.bal's own GET .../approve handler).
  promotionRequestApprove: (id: number, from: "functional_lead" | "promotion_board") =>
    `${promotionBackendUrl}/promotion/requests/${id}/approve?from=${from}`,
  // GET /promotion/requests/{id}/promotable-roles — the roles the request's
  // job band can be changed to.
  promotionRequestPromotableRoles: (id: number) =>
    `${promotionBackendUrl}/promotion/requests/${id}/promotable-roles`,
  promotionRequestReject: (id: number, from: "functional_lead" | "promotion_board", reason: string) =>
    `${promotionBackendUrl}/promotion/requests/${id}/reject?from=${from}&reason=${encodeURIComponent(reason)}`,
  // PATCH /promotion/requests — body is ApplicationUpdateData. Two different
  // shapes share this one endpoint: {id, promotingJobBand, promotedJobRole?}
  // (Functional Lead's job-band edit dialog, with the role only when one is
  // picked) and {id, reasonForRejection} (the Admin Portal's Individual
  // Contributor tab, editing a declined reason after the fact) — same URL,
  // same HR_ADMIN/FUNCTIONAL_LEAD/PROMOTION_BOARD_MEMBER server-side gate, the
  // caller just sends whichever fields it's editing.
  promotionRequestUpdate: () => `${promotionBackendUrl}/promotion/requests`,

  // ---- Admin Portal --------------------------------------------------------
  //
  // Admin-gated server-side (HR_ADMIN), same backend as everything above.

  // POST /promotion/cycles — creates a new cycle (PromotionCycleManagePanel's
  // own "Create" form). GET /promotion/cycles/{id}/end — ends the currently
  // OPEN cycle; a bare GET with the action encoded in the URL suffix, same
  // convention as approve/reject above (source's own service.bal handler).
  promotionCycleCreate: () => `${promotionBackendUrl}/promotion/cycles`,
  promotionCycleEnd: (id: number) => `${promotionBackendUrl}/promotion/cycles/${id}/end`,
  // GET .../requests/{id}/send-email-notification?effectiveDate=<date> — the
  // Notification Hub's own "send the outcome email" action, for requests
  // whose automatic notification hasn't gone out yet
  // (isNotificationEmailSent === false). effectiveDate is only meaningful
  // (and only sent) for an APPROVED request; omitted for REJECTED/FL_REJECTED.
  promotionRequestNotify: (id: number, effectiveDate?: string) =>
    `${promotionBackendUrl}/promotion/requests/${id}/send-email-notification${
      effectiveDate ? `?effectiveDate=${encodeURIComponent(effectiveDate)}` : ""
    }`,
  // GET .../requests/{id}/remove|submit — the Withdrawal Requests tab's own
  // approve/reject actions on a WITHDRAW-status request. Named for their
  // side effect, not the UI verb: "remove" APPROVES the withdrawal (request
  // becomes REMOVED, terminal); "submit" REJECTS it (request reverts to its
  // prior submitted/active state) — source's own literal endpoint names,
  // kept as-is rather than relabelled, since nothing here is a new backend.
  promotionRequestWithdrawApprove: (id: number) => `${promotionBackendUrl}/promotion/requests/${id}/remove`,
  promotionRequestWithdrawReject: (id: number) => `${promotionBackendUrl}/promotion/requests/${id}/submit`,
  // POST /promotion/requests/time-based — bulk-imports TIME_BASED promotion
  // requests for the open cycle from a Google Sheet. `type: "PAR_APP"` is a
  // real wire value but has no server implementation yet either (source's
  // own UI radio option is a same-shaped stub — see the Admin Portal doc's
  // deviation entry).
  timeBasedPromotionImport: () => `${promotionBackendUrl}/promotion/requests/time-based`,
  // GET /users, DELETE /users/{id}, POST/PATCH /users (bare collection URL
  // for both — the caller's payload shape decides insert vs. update, same
  // convention promotionRequestUpdate above already follows for PATCH).
  // Every op here is HR_ADMIN-only server-side. This is promotion-app's own
  // *system users* resource (an account + its Role[] + optional
  // functionalLeadAccessLevels) — distinct from the employee directory
  // (`employeesFilterLeads` below) and from people-app's own admin users.
  users: () => `${promotionBackendUrl}/users`,
  userDelete: (id: number) => `${promotionBackendUrl}/users/${id}`,
  // GET /business-units — promotion-app's own BU→Department→Team tree
  // (BUAccessLevel[]), used only to populate the Functional Lead ACL
  // selector when creating/editing a system user. Distinct from people-app's
  // own /business-units (peopleServiceUrls.businessUnits) — a different
  // backend, a different shape (this one nests departments/teams inline).
  businessUnits: () => `${promotionBackendUrl}/business-units`,
  // GET /business-units/sync?googleSheet=<url> — bulk-imports/refreshes the
  // system user list from a Google Sheet. A GET despite writing, matching
  // source's own endpoint (not a mistake to "fix" here — same backend).
  businessUnitsSync: (googleSheetUrl: string) =>
    `${promotionBackendUrl}/business-units/sync?googleSheet=${encodeURIComponent(googleSheetUrl)}`,
  // GET /app-configs?key=<key> — a tiny key/value flag store, polled while a
  // background sync is running. Two independent keys share this one
  // endpoint: SYNC_STATE (user sync, above) and TIME_BASED_PROMOTION_STATE
  // (the time-based import above) — never mix the two up client-side, the
  // backend tracks them completely separately.
  appConfig: (key: string) => `${promotionBackendUrl}/app-configs?key=${encodeURIComponent(key)}`,
  // GET /employees?filterLeads=true|false — promotion-app's own employee
  // directory lookup, used by the user-insert/transfer-access pickers.
  // Distinct from promotionEmployees above (managerEmail/additionalManagerEmail
  // scoped reports) and from people-app's own employee search.
  employeesFilterLeads: (filterLeads: boolean) =>
    `${promotionBackendUrl}/employees?filterLeads=${filterLeads}`,

  // GET /promotion/history — pre-HRIS promotions migrated out of the old
  // People HR system (Promotion Cycle History's own People HR Archive tab).
  // Every param is optional; omitting all three returns the whole archive
  // (~338 KB, paged client-side — see ArchivedPromotion's own comment).
  promotionArchive: (params: { search?: string; startDate?: string; endDate?: string; employeeEmail?: string }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.employeeEmail) qs.set("employeeEmail", params.employeeEmail);
    const query = qs.toString();
    return `${promotionBackendUrl}/promotion/history${query ? `?${query}` : ""}`;
  },
};

// ---------------------------------------------------------------------------
// Menu (cafeteria) backend. Daily menu, lunch feedback, and dinner-on-demand
// orders. The service is reused unchanged from the standalone app.
//
// Every path is fixed — no builder takes an argument, because the caller is
// always identified by the token rather than by a path segment.
export const menuBackendUrl: string = window.config?.ONE_WSO2_MENU_BACKEND_URL ?? "";

export function isMenuBackendConfigured(): boolean {
  return Boolean(menuBackendUrl);
}

export const menuServiceUrls = {
  // Employee profile + privileges. Also the source of the department / team /
  // manager email an order carries.
  userInfo: `${menuBackendUrl}/user-info`,
  // The configured lunch-feedback window. Optional in practice: the standalone
  // app never called it, so it may not be published through the gateway. A 404
  // is tolerated and the hard-coded fallback window applies.
  metaInfo: `${menuBackendUrl}/meta-info`,
  menu: `${menuBackendUrl}/menu`,
  feedback: `${menuBackendUrl}/feedback`,
  // GET the current order, POST to place or change it, DELETE to cancel.
  dinner: `${menuBackendUrl}/dinner`,
};

// ---------------------------------------------------------------------------
// Amplify API (amplify-api, reached only through its API proxy at the cell
// edge). Employees share official WSO2 LinkedIn posts and earn points; PO and
// Marketing register those posts.
//
// Trailing slashes stripped for the same reason as tilBackendUrl.
export const amplifyBackendUrl: string = (
  window.config?.ONE_WSO2_AMPLIFY_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isAmplifyBackendConfigured(): boolean {
  return Boolean(amplifyBackendUrl);
}

export const amplifyServiceUrls = {
  // The caller, their amplify_* roles and LinkedIn connection status.
  me: `${amplifyBackendUrl}/me`,
  // GET a page (status, window, tag, page, size), priority first then newest.
  // POST to register (PO/Marketing only, checked server-side); ?shareNow=true
  // also starts a Run.
  campaigns: `${amplifyBackendUrl}/campaigns`,
  // PATCH with the version that was read (PO/Marketing only).
  campaign: (id: string) => `${amplifyBackendUrl}/campaigns/${encodeURIComponent(id)}`,
  // POST "share this for me" — one per campaign per employee.
  shares: (id: string) => `${amplifyBackendUrl}/campaigns/${encodeURIComponent(id)}/shares`,
  myShares: `${amplifyBackendUrl}/me/shares`,
  categories: `${amplifyBackendUrl}/categories`,
  // Company top N, the caller's standing and My Team.
  leaderboard: `${amplifyBackendUrl}/leaderboard`,
  // Teams or BUs ranked against each other (open to every employee, ADR-035).
  leaderboardTop: `${amplifyBackendUrl}/leaderboard/top`,
  leaderboardGroups: `${amplifyBackendUrl}/leaderboard/groups`,
  // A closed month's final company board (`YYYY-MM`), CAN_ADMIN only.
  leaderboardMonth: (month: string) => `${amplifyBackendUrl}/admin/leaderboard/months/${encodeURIComponent(month)}`,
  // The boards under Dashboarding (CAN_DASHBOARD only, 403 for anyone else).
  dashboardOperations: `${amplifyBackendUrl}/dashboards/operations`,
  dashboardCampaigns: `${amplifyBackendUrl}/dashboards/campaigns`,
  dashboardParticipation: `${amplifyBackendUrl}/dashboards/participation`,
  dashboardExport: `${amplifyBackendUrl}/dashboards/export`,
  dashboardPeople: `${amplifyBackendUrl}/dashboards/people`,
  // POST re-queues a FAILED Novera announcement by campaign id (CAN_ADMIN only, 409 if it is not FAILED).
  adminAnnouncementRetry: (campaignId: string) =>
    `${amplifyBackendUrl}/admin/announcements/${encodeURIComponent(campaignId)}/retry`,
  // POST queues the Novera announcement for a post that has none (CAN_ADMIN only, 409 once one exists).
  adminAnnouncementSend: (campaignId: string) =>
    `${amplifyBackendUrl}/admin/announcements/${encodeURIComponent(campaignId)}/send`,
  dashboardGlance: `${amplifyBackendUrl}/dashboards/glance`,
  dashboardScorecard: `${amplifyBackendUrl}/dashboards/scorecard`,
  dashboardInfluence: `${amplifyBackendUrl}/dashboards/influence`,
  connectStart: `${amplifyBackendUrl}/connections/linkedin/start`,
  connectComplete: `${amplifyBackendUrl}/connections/linkedin/complete`,
  connectRemove: `${amplifyBackendUrl}/connections/linkedin`,
  connectDecline: `${amplifyBackendUrl}/connections/linkedin/decline`,
  // POST an employee's own post, written in Amplify and published on LinkedIn as them (every employee); GET the
  // caller's own posts with the rules a new one must meet.
  ownPosts: `${amplifyBackendUrl}/own-posts`,
  // POST an own post's photo as raw JPEG or PNG bytes (not JSON; up to 5 MB). Answers LinkedIn's image id, which
  // the JSON `ownPosts` POST then sends as `photo.linkedinImageUrn`.
  ownPostPhotos: `${amplifyBackendUrl}/own-posts/photos`,
  myOwnPosts: `${amplifyBackendUrl}/me/own-posts`,
  // GET the caller's own posts sent for review before writing in Amplify replaced pasting a link.
  myExternalShares: `${amplifyBackendUrl}/me/external-shares`,
  // GET every rule version, POST a new value from now on (CAN_POINT_RULES only).
  poPointRules: `${amplifyBackendUrl}/po/point-rules`,
  // POST a signed correction, or cancel one ledger row by reference (CAN_ADJUST_POINTS only).
  poPointsAdjustments: `${amplifyBackendUrl}/po/points/adjustments`,
  poPointsReverse: (reference: string) => `${amplifyBackendUrl}/po/points/${encodeURIComponent(reference)}/reverse`,
  // GET people who have used Amplify, by name or email (q, limit; CAN_ADJUST_POINTS only).
  poPeople: `${amplifyBackendUrl}/po/people`,
  // GET one person's ledger rows, newest first (page, size). Anyone beyond self and team needs CAN_ADJUST_POINTS.
  pointsHistory: (employeeId: string) => `${amplifyBackendUrl}/team/${encodeURIComponent(employeeId)}/history`,
  // GET the caller's standing for a period (period=ALL or YYYY-MM) and their Coins.
  myPoints: `${amplifyBackendUrl}/me/points`,
  // POST (no body): captures the caller's default WSO2 Coins wallet with their own token; answers it masked.
  myCoinsWallet: `${amplifyBackendUrl}/me/coins/wallet`,
  // GET the points each action earns today (every employee).
  pointValues: `${amplifyBackendUrl}/point-values`,
  // GET and PUT the Coins rate, schedule and own-post daily limit (CAN_POINT_RULES only).
  poSettings: `${amplifyBackendUrl}/po/settings`,
  // GET and PUT every editable setting, the wallet switch included (CAN_ADMIN only).
  adminSettings: `${amplifyBackendUrl}/admin/settings`,
  // POST: the caller opened a post to repost it on LinkedIn themselves (the engagement sync looks for it for 24 h).
  nativeIntent: (campaignId: string) => `${amplifyBackendUrl}/campaigns/${encodeURIComponent(campaignId)}/native-intent`,
  // GET the caller's own reposts on LinkedIn and whether each was found (LOOKING, DETECTED, NOT_FOUND).
  myNativeIntents: `${amplifyBackendUrl}/me/native-intents`,
  // GET (status and today's calls) and DELETE (disconnect) the company page connection (CAN_ADMIN only).
  linkedinPage: `${amplifyBackendUrl}/admin/linkedin-page`,
  linkedinPageConnectStart: `${amplifyBackendUrl}/admin/linkedin-page/connect/start`,
  linkedinPageConnectComplete: `${amplifyBackendUrl}/admin/linkedin-page/connect/complete`,
  // GET the ledger rows waiting for the PO team (ACTION_REQUIRED), oldest first (CAN_ADJUST_POINTS only).
  poPointsActionRequired: `${amplifyBackendUrl}/po/points/action-required`,
  // POST {status: HELD} clears an action-required row; it then converts to Coins without another check.
  // GET (status) and DELETE (turn off) the caller's Reach consent: Amplify reads the analytics of their own posts.
  reachConnection: `${amplifyBackendUrl}/me/connections/reach`,
  reachConnectStart: `${amplifyBackendUrl}/me/connections/reach/start`,
  reachConnectComplete: `${amplifyBackendUrl}/me/connections/reach/complete`,
  // GET/PUT {allowed, version?}: whether colleagues may tag the caller in their posts (opt-in, ADR-052).
  mentionConsent: `${amplifyBackendUrl}/me/mention-consent`,
  // GET ?q=: who the caller can tag (colleagues who allow it, the company page); names and teams only.
  mentions: `${amplifyBackendUrl}/mentions`,
  referral: `${amplifyBackendUrl}/me/referral`,
  referralColleagues: `${amplifyBackendUrl}/referral/colleagues`,
  // POST {reasonCode, note?}: removes an invalid engagement (reverses its points, never scored again).
  poPointsRemove: (reference: string) => `${amplifyBackendUrl}/po/points/${encodeURIComponent(reference)}/remove`,
  poPointsSettlement: (reference: string) => `${amplifyBackendUrl}/po/points/${encodeURIComponent(reference)}/settlement`,
};

// ---------------------------------------------------------------------------
// Today I Learned backend (til-backend) — a company-wide feed of learnings
// from customers, partners, and internal sources.
//
// Trailing slashes stripped for the same reason as dueDiligenceBackendUrl —
// every URL below concatenates a path onto this.
export const tilBackendUrl: string = (
  window.config?.ONE_WSO2_TIL_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isTilBackendConfigured(): boolean {
  return Boolean(tilBackendUrl);
}

export const tilServiceUrls = {
  // Identity + whether the caller may delete other people's entries.
  userInfo: `${tilBackendUrl}/user-info`,
  // The rules the entry form shows, e.g. the learning's length limit.
  settings: `${tilBackendUrl}/settings`,
  // GET one page (q, createdFrom, createdBefore, mine, limit, offset) to
  // list, POST to create.
  submissions: `${tilBackendUrl}/submissions`,
  // GET one entry; PUT or DELETE it as its author or a moderator (checked
  // server-side).
  submission: (id: string) => `${tilBackendUrl}/submissions/${encodeURIComponent(id)}`,
  // POST to send an entry whose Google Chat announcement failed. Moderators
  // only, and only while it's unsent (checked server-side).
  notify: (id: string) => `${tilBackendUrl}/submissions/${encodeURIComponent(id)}/notify`,
  // Customer-name autocomplete (where == "Customer"). Always returns 200
  // with an array -- [] both for "no matches" and for "this feature isn't
  // configured on the backend", so the form can't tell those apart and
  // doesn't need to; either way it just has no suggestions to show.
  customersSearch: (q: string) => `${tilBackendUrl}/customers/search?q=${encodeURIComponent(q)}`,
};

// ---------------------------------------------------------------------------
// Subscription backend (digiops-hr subscription-app). The two paid staff
// services an employee opts in and out of — PickMe Commute and LaaS (lunch as
// a service) — plus the admin screens that manage them on someone's behalf.
//
// Unlike every builder above, the subject's email is a PATH SEGMENT rather
// than something the token alone decides. The service reads it and compares it
// with the JWT's own email: equal means self-service (date windows enforced),
// different means an admin acting for someone else (windows bypassed, admin
// group required). So each builder takes an email — the caller's own address
// for the self-service screen, the selected employee's for the admin one.
export const subscriptionBackendUrl: string =
  window.config?.ONE_WSO2_SUBSCRIPTION_BACKEND_URL ?? "";

export function isSubscriptionBackendConfigured(): boolean {
  return Boolean(subscriptionBackendUrl);
}

// ---------------------------------------------------------------------------
// Email Group Manager backend (digiops-infra/apps/email-group-manager). Lets
// an employee browse the company's Google Groups mailing lists, subscribe or
// unsubscribe themselves, and — client-side only, no backend of its own —
// build an email signature.
//
// The source app's own GET /user-info is NOT reused here: this webapp already
// has an identical call (people-app's, via @api/useUserInfo) for the
// signed-in caller's name, designation and work email, and asking a second
// backend the same question would just be a second round trip for the same
// answer. `isAdmin` on the source response was dead code even in the
// original — nothing in its UI branched on it — so it has no equivalent here.
export const emailGroupsBackendUrl: string =
  window.config?.ONE_WSO2_EMAIL_GROUPS_BACKEND_URL ?? "";

export function isEmailGroupsBackendConfigured(): boolean {
  return Boolean(emailGroupsBackendUrl);
}

export const emailGroupsServiceUrls = {
  // Groups every employee is subscribed to automatically. Read-only — there is
  // no endpoint to leave one.
  defaultGroups: `${emailGroupsBackendUrl}/default-google-groups`,
  // The full catalog the caller may subscribe to or unsubscribe from.
  allGroups: `${emailGroupsBackendUrl}/all-google-groups`,
  // The caller's own current memberships — a mix of default groups, catalog
  // groups they opted into, and groups an admin added them to that aren't in
  // the catalog at all ("other" groups on the page).
  userGroups: `${emailGroupsBackendUrl}/user-google-groups`,
  // PATCH, body `{groupName, userEmail}`. The subject is not decided by a path
  // segment or the token alone — it's a field in the payload — so unlike every
  // other backend in this file these two calls are the same URL regardless of
  // who they're for; that's fine, because the only caller this page ever acts
  // for is the signed-in employee themself.
  subscribe: `${emailGroupsBackendUrl}/google-group/subscribe`,
  unsubscribe: `${emailGroupsBackendUrl}/google-group/unsubscribe`,
};

export const subscriptionServiceUrls = {
  // Distance ranges, the four opt-in/opt-out day boundaries, the LaaS price,
  // the fee-exempt groups AND the names of the two admin groups. One call
  // supplies both the page's content and the vocabulary its gate needs — see
  // useSubscriptionGate for why the group names can't be hard-coded here.
  metaInfo: `${subscriptionBackendUrl}/subscriptions/meta-info`,
  // The admin picker's roster: active + marked-leaver employees. 403s for a
  // caller in neither admin group, so it is only ever fetched from the admin
  // screen.
  employees: `${subscriptionBackendUrl}/employees`,
  // GET returns the subscription or 404 when the employee has never had one.
  commute: (email: string) =>
    `${subscriptionBackendUrl}/commutes/${encodeURIComponent(email)}`,
  subscribeCommute: (email: string) =>
    `${subscriptionBackendUrl}/commutes/${encodeURIComponent(email)}/subscribe`,
  unsubscribeCommute: (email: string) =>
    `${subscriptionBackendUrl}/commutes/${encodeURIComponent(email)}/unsubscribe`,
  // Singular "meal" — the service's own spelling, not a typo.
  meal: (email: string) => `${subscriptionBackendUrl}/meal/${encodeURIComponent(email)}`,
  subscribeMeal: (email: string) =>
    `${subscriptionBackendUrl}/meal/${encodeURIComponent(email)}/subscribe`,
  unsubscribeMeal: (email: string) =>
    `${subscriptionBackendUrl}/meal/${encodeURIComponent(email)}/unsubscribe`,
};

// ---------------------------------------------------------------------------
// GRC Platform — the Security perspective (Risk Hub, Audit Hub and Admin
// Console), lifted from grc-tools/apps/grc-platform.
//
// ONE THING ABOUT THIS BACKEND THAT NO SIBLING HERE SHARES: it verifies the
// token's `aud`, and each Asgardeo application mints its own. It used to accept
// a single AUTH_AUDIENCE — the GRC webapp's client id — so every request from
// here 401'd with `token has invalid audience`. That backend now takes a
// comma-separated set, and AUTH_AUDIENCE
// names this app's client id too.
//
// Left here because the failure is otherwise unrecognisable: a 401 on EVERY
// Security call, including /me/privileges, while every other backend in this
// app works. If that comes back, check AUTH_AUDIENCE before anything else. A
// second IdP entry is NOT the fix — the backend's runtime map is keyed by
// issuer and both apps share one, so it would overwrite the first.
//
// CORS is not a factor either way, despite that backend's own
// middleware/cors.go allowing exactly one origin. It never reaches the browser:
// requests go through the Choreo gateway, which answers the preflight itself
// and reflects the caller's origin. Measured with an OPTIONS against stage. The
// Go middleware only matters to a browser hitting the service directly.
//
// These screens send THIS APP'S ACCESS TOKEN, like every other backend here —
// not the ID token the GRC source sends. See features/security/grc/shim.
//
// Named for the BACKEND (grc-platform), not for the perspective. The label on
// that perspective is a product decision that has already changed once —
// "Security" became "Security and Compliance" — and a config key that tracks a
// label goes stale the next time. The service, its Choreo component and its
// repo are all called grc-platform, so this name stays greppable across all
// three.
export const securityBackendUrl: string = (
  window.config?.ONE_WSO2_GRC_PLATFORM_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isSecurityBackendConfigured(): boolean {
  return Boolean(securityBackendUrl);
}

// ---------------------------------------------------------------------------
// Evidence Portal backend — the third app under Security and Compliance,
// lifted from grc-tools/apps/evidence-app alongside the GRC Platform above.
// A separate service with its own backend, so its own key and its own
// trailing-slash strip (every endpoint below it is built by appending a
// leading "/", the same convention securityBackendUrl and every other
// backend URL in this file follow).
export const evidencePortalBackendUrl: string = (
  window.config?.ONE_WSO2_EVIDENCE_PORTAL_BACKEND_URL ?? ""
).replace(/\/+$/, "");

export function isEvidencePortalBackendConfigured(): boolean {
  return Boolean(evidencePortalBackendUrl);
}

// ---------------------------------------------------------------------------
// Sales backend. Sales is the One WSO2 perspective for the call-review
// experience; the service behind it is people-ops-suite's meet-app backend,
// reused unchanged. The naming difference is deliberate and worth knowing: the
// config key and everything in this app say "sales" because that is what a
// user opens, while the contract, the roles and the error messages all belong
// to meet-app.
//
// The config key keeps its original name, ONE_WSO2_REVOPS_BACKEND_URL, on purpose: it is set in
// every environment's config.js, and renaming it would need each deployment changed in step.
// CadO2 — the quote tool under Sales → CadO2. Its own Go backend, configured
// with the version segment included; every quote, approval and admin call goes
// here. Unset means "not connected": CadO2's pages say so and make no requests.
// Gated as a whole by the `cado2` preview flag as well (previewFeatures.ts).
export const cado2BackendUrl: string = stripTrailingSlashes(window.config?.ONE_WSO2_CADO2_BACKEND_URL ?? "");

export function isCado2BackendConfigured(): boolean {
  return Boolean(cado2BackendUrl);
}

const encodeSegment = (value: string | number): string => encodeURIComponent(String(value));

// Procurement — Me → Procurement, purchase requests through to Procurement
// assignment. Its own backend, version segment included. Unset means "not
// connected": its pages say so and make no requests.
export const procurementBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_PROCUREMENT_BACKEND_URL ?? "",
);

export function isProcurementBackendConfigured(): boolean {
  return Boolean(procurementBackendUrl);
}

export const procurementServiceUrls = {
  me: `${procurementBackendUrl}/me`,
  meTeamLead: `${procurementBackendUrl}/me/team-lead`,
  referenceData: (type: string): string => `${procurementBackendUrl}/reference-data?type=${encodeSegment(type)}`,
  budgetApprovers: (businessUnit: string, region: string): string => {
    const q = new URLSearchParams();
    if (businessUnit) q.set("businessUnit", businessUnit);
    if (region) q.set("region", region);
    return `${procurementBackendUrl}/budget-approvers?${q.toString()}`;
  },
  engagementCodes: (businessUnit: string): string =>
    `${procurementBackendUrl}/engagement-codes?businessUnit=${encodeSegment(businessUnit)}`,
  /** GET lists every budget approver, offered or not; POST makes an employee one. Procurement admins only. */
  settingsBudgetApprovers: `${procurementBackendUrl}/settings/budget-approvers`,
  /** GET lists the options of every list of the form, offered or not; POST adds one. Procurement admins only. */
  settingsReferenceData: `${procurementBackendUrl}/settings/reference-data`,
  /** PUT changes the label of an option and whether it is offered. */
  settingsReferenceItem: (id: string): string =>
    `${procurementBackendUrl}/settings/reference-data/${encodeSegment(id)}`,
  /** PUT changes whether a budget approver is offered and what they cover. */
  settingsBudgetApprover: (id: string): string =>
    `${procurementBackendUrl}/settings/budget-approvers/${encodeSegment(id)}`,
  /** PUT replaces the budget details of an approved or assigned request. */
  requestBudget: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/budget`,
  /** POST adds a collaborator to an approved or assigned request, by email. */
  requestCollaborators: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/collaborators`,
  /** DELETE removes a collaborator from a request. */
  requestCollaborator: (requestId: string, email: string): string =>
    `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/collaborators/${encodeSegment(email)}`,
  /** GET lists the members of the Procurement user and admin groups, for Procurement users and admins. */
  teamMembers: `${procurementBackendUrl}/procurement/team`,
  directoryEmployees: (query: string, leadsOnly: boolean): string =>
    `${procurementBackendUrl}/directory/employees?query=${encodeSegment(query)}${leadsOnly ? "&leadsOnly=true" : ""}`,
  requests: (limit: number, offset = 0): string =>
    `${procurementBackendUrl}/requests?limit=${encodeSegment(limit)}${offset > 0 ? `&offset=${encodeSegment(offset)}` : ""}`,
  approvals: (limit: number, status?: string, offset = 0, search?: string): string =>
    `${procurementBackendUrl}/approvals?limit=${encodeSegment(limit)}${status ? `&status=${encodeSegment(status)}` : ""}${search ? `&search=${encodeSegment(search)}` : ""}${offset > 0 ? `&offset=${encodeSegment(offset)}` : ""}`,
  teamQueue: (
    limit: number,
    status?: string,
    priority?: string,
    offset = 0,
    assignee?: string,
    search?: string,
    category?: string,
    businessUnit?: string,
    region?: string,
  ): string =>
    `${procurementBackendUrl}/procurement/requests?limit=${encodeSegment(limit)}${status ? `&status=${encodeSegment(status)}` : ""}${priority ? `&priority=${encodeSegment(priority)}` : ""}${assignee ? `&assignee=${encodeSegment(assignee)}` : ""}${search ? `&search=${encodeSegment(search)}` : ""}${category ? `&category=${encodeSegment(category)}` : ""}${businessUnit ? `&businessUnit=${encodeSegment(businessUnit)}` : ""}${region ? `&region=${encodeSegment(region)}` : ""}${offset > 0 ? `&offset=${encodeSegment(offset)}` : ""}`,
  assignRequest: (requestId: string, email?: string): string =>
    `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/assign${email ? `/${encodeSegment(email)}` : ""}`,
  unassignRequest: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/unassign`,
  requestPriority: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/priority`,
  decideRequest: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/decision`,
  overrideRequest: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/override`,
  createRequest: `${procurementBackendUrl}/requests`,
  request: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}`,
  submitRequest: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/submit`,
  cancelRequest: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/cancel`,
  /** PUT names another team lead for a request that waits for its first decision. */
  requestTeamLead: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/team-lead`,
  /** GET lists a request's files; POST attaches one. */
  attachments: (requestId: string): string => `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/attachments`,
  /** GET downloads one file of a request; DELETE removes it. */
  attachment: (requestId: string, attachmentId: string): string =>
    `${procurementBackendUrl}/requests/${encodeSegment(requestId)}/attachments/${encodeSegment(attachmentId)}`,
};

export const cado2ServiceUrls = {
  // The caller's CadO2 roles (SALES, ADMIN) and approval roles. Decides the rail
  // and every CadO2 route; the backend re-checks each call on its own.
  me: `${cado2BackendUrl}/me`,
  legalEntities: (activeOnly = false): string =>
    `${cado2BackendUrl}/legal-entities${activeOnly ? "?active=true" : ""}`,
  legalEntity: (id: number): string => `${cado2BackendUrl}/legal-entities/${encodeSegment(id)}`,
  // PUT: the entities' order, every ID once (D161).
  legalEntityOrder: `${cado2BackendUrl}/admin/legal-entities/order`,
  // Salesforce lookups, read live through the backend.
  accounts: (nameContains: string): string =>
    `${cado2BackendUrl}/accounts?nameContains=${encodeSegment(nameContains)}&limit=20`,
  accountOpportunities: (accountId: string, status: "open" | "won" = "open"): string =>
    `${cado2BackendUrl}/accounts/${encodeSegment(accountId)}/opportunities?status=${encodeSegment(status)}`,
  // The contacts on an opportunity (D124): the billing and security contacts
  // are chosen from these only.
  opportunityContacts: (opportunityId: string): string =>
    `${cado2BackendUrl}/opportunities/${encodeSegment(opportunityId)}/contacts`,
  // The opportunity's product lines as they are in Salesforce now (D147); with
  // the quote's price book and currency, checked for loading (D150).
  opportunityLines: (opportunityId: string): string =>
    `${cado2BackendUrl}/opportunities/${encodeSegment(opportunityId)}/products`,
  // A renewal opportunity's own product lines, each sorted for import into
  // the quote with its price book and currency (D178).
  opportunityImport: (opportunityId: string, currency: string, pricebookId: string): string =>
    `${cado2BackendUrl}/opportunities/${encodeSegment(opportunityId)}/import?${new URLSearchParams({ currency, pricebookId }).toString()}`,
  // One page of a price book's products in a currency. Paged server-side by
  // limit/offset (Salesforce stops at offset 2000).
  products: (
    currency: string,
    nameContains: string,
    page: { pricebookId: string; limit: number; offset: number },
  ): string => {
    const q = new URLSearchParams({
      currency,
      pricebookId: page.pricebookId,
      limit: String(page.limit),
      offset: String(page.offset),
    });
    if (nameContains) q.set("search", nameContains);
    return `${cado2BackendUrl}/products?${q.toString()}`;
  },
  pricebooks: (currency: string): string => `${cado2BackendUrl}/pricebooks?currency=${encodeSegment(currency)}`,
  currencies: `${cado2BackendUrl}/currencies`,
  quoteSettings: `${cado2BackendUrl}/quote-settings`,
  featureFlags: `${cado2BackendUrl}/feature-flags`,
  pricingPreview: `${cado2BackendUrl}/pricing/preview`,
  quotes: `${cado2BackendUrl}/quotes`,
  // The Quotes page: scope "mine" (the default) or "all" (every AM's quotes,
  // D70), one page at a time, searched and sorted by the backend (D148);
  // byAccount pages accounts, for the tree.
  quoteList: (p: {
    scope: string;
    q: string;
    sort: string;
    order: string;
    byAccount: boolean;
    limit: number;
    offset: number;
  }): string => {
    const q = new URLSearchParams({ limit: String(p.limit), offset: String(p.offset), sort: p.sort, order: p.order });
    if (p.scope !== "mine") q.set("scope", p.scope);
    if (p.byAccount) q.set("group", "account");
    if (p.q) q.set("q", p.q);
    return `${cado2BackendUrl}/quotes?${q.toString()}`;
  },
  quote: (quoteId: number): string => `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}`,
  quoteRevise: (quoteId: number): string => `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/revise`,
  // A new quote on the same opportunity, a copy of this version (D108).
  quoteClone: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/clone`,
  quoteClose: (quoteId: number): string => `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/close`,
  // Makes the quote its opportunity's primary quote, or releases it (D68).
  quotePrimary: (quoteId: number): string => `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/primary`,
  // The quotes on an opportunity, with which is primary (D68).
  opportunityQuotes: (opportunityId: string): string =>
    `${cado2BackendUrl}/opportunities/${encodeSegment(opportunityId)}/quotes`,
  // Whether the opportunity is still open in Salesforce (D164).
  opportunityState: (opportunityId: string): string =>
    `${cado2BackendUrl}/opportunities/${encodeSegment(opportunityId)}/state`,
  // What AMs may do with quotes they don't own (D69; Admin).
  adminQuoteAccess: `${cado2BackendUrl}/admin/quote-access`,
  adminSalesforceSync: `${cado2BackendUrl}/admin/salesforce-sync`,
  // Whether approval emails go out (D103; Admin).
  adminEmailNotifications: `${cado2BackendUrl}/admin/email-notifications`,
  adminQuoteVersions: `${cado2BackendUrl}/admin/quote-versions`,
  // Insights (D106): Deal Desk and above, Admins.
  insightsApprovalOperations: `${cado2BackendUrl}/insights/approval-operations`,
  insightsQuotes: `${cado2BackendUrl}/insights/quotes`,
  insightsQuote: (quoteId: number): string => `${cado2BackendUrl}/insights/quotes/${encodeSegment(quoteId)}`,
  quoteAuditEvents: (quoteId: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/audit-events`,
  quoteVersion: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}`,
  quoteSubmit: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/submit`,
  quoteSync: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/sync`,
  // What a sync would change on the opportunity (D138).
  quoteSyncPreview: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/sync/preview`,
  // How Salesforce differs from a draft, and taking it (D173).
  quoteSalesforceChanges: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/salesforce-changes`,
  quoteRefreshFromSalesforce: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/refresh-from-salesforce`,
  quoteRecall: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/recall`,
  // A version's order form documents: GET lists them, POST issues the order form.
  quoteDocuments: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/documents`,
  // A PDF rendered on request and never stored. POST, though it changes nothing.
  quoteOrderFormPreview: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/documents/preview`,
  quoteDocumentFile: (quoteId: number, documentId: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/documents/${encodeSegment(documentId)}/file`,
  // Retries attaching the primary quote's order form to its opportunity (D111).
  quoteDocumentAttach: (quoteId: number, documentId: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/documents/${encodeSegment(documentId)}/attach`,
  approvalPreview: `${cado2BackendUrl}/approvals/preview`,
  storedApprovalPreview: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/approval-preview`,
  approval: (quoteId: number, version: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/approval`,
  approvalDecision: (
    quoteId: number,
    version: number,
    stepId: number,
    outcome: "approve" | "return",
  ): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/approval/steps/${encodeSegment(stepId)}/${outcome}`,
  // D120: Deal Desk approves a stuck step for its approver.
  approvalOnBehalf: (quoteId: number, version: number, stepId: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/versions/${encodeSegment(version)}/approval/steps/${encodeSegment(stepId)}/approve-on-behalf`,
  approvalInbox: `${cado2BackendUrl}/approvals/inbox`,
  /** D195: the caller's own decisions, a page at a time; only the set parameters are sent. */
  approvalDecided: (p: Record<string, string>): string => {
    const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== ""));
    return `${cado2BackendUrl}/approvals/decided?${q.toString()}`;
  },
  approvalMatrix: `${cado2BackendUrl}/admin/approval-matrix`,
  approvalMatrixChanges: `${cado2BackendUrl}/admin/approval-matrix/changes`,
  approvalMatrixProducts: `${cado2BackendUrl}/admin/approval-matrix/products`,
  adminApprovalSlas: `${cado2BackendUrl}/admin/approval-slas`,
  adminApprovalSlaChanges: `${cado2BackendUrl}/admin/approval-slas/changes`,
  productClassifications: `${cado2BackendUrl}/admin/product-classifications`,
  productClassification: (classification: string): string =>
    `${cado2BackendUrl}/admin/product-classifications/${encodeSegment(classification)}`,
  // Legal terms: the texts quotes use; Admin › Legal Texts; Legal's terms on a version.
  legalConfig: `${cado2BackendUrl}/legal`,
  adminLegal: `${cado2BackendUrl}/admin/legal`,
  adminLegalText: (key: string): string => `${cado2BackendUrl}/admin/legal/texts/${encodeSegment(key)}`,
  adminLegalNotices: `${cado2BackendUrl}/admin/legal/notices`,
  adminLegalNotice: (id: number): string => `${cado2BackendUrl}/admin/legal/notices/${id}`,
  adminLegalChanges: `${cado2BackendUrl}/admin/legal/changes`,
  legalTerms: (quoteId: number, versionNumber: number): string =>
    `${cado2BackendUrl}/quotes/${quoteId}/versions/${versionNumber}/legal-terms`,
  // Deal Desk writes the special terms during its approval (D128).
  specialTerms: (quoteId: number, versionNumber: number): string =>
    `${cado2BackendUrl}/quotes/${quoteId}/versions/${versionNumber}/special-terms`,
  // Deal Desk and Legal lenses (D129, D140).
  review: (quoteId: number, versionNumber: number): string =>
    `${cado2BackendUrl}/quotes/${quoteId}/versions/${versionNumber}/review`,
  // The Deal Desk board, a column at a time (D130).
  deskColumn: (column: string, query: string): string => `${cado2BackendUrl}/desk/columns/${column}${query ? `?${query}` : ""}`,
  // Supporting documents (DGD-10): the Admin's library of PDFs, and what a
  // quote adds after its order form.
  supportingDocuments: `${cado2BackendUrl}/supporting-documents`,
  quoteSupportingDocuments: (quoteId: number): string =>
    `${cado2BackendUrl}/quotes/${encodeSegment(quoteId)}/supporting-documents`,
  adminSupportingDocuments: `${cado2BackendUrl}/admin/supporting-documents`,
  adminSupportingDocumentsOrder: `${cado2BackendUrl}/admin/supporting-documents/order`,
  adminSupportingDocument: (id: number, action?: "versions" | "retire" | "restore" | "file"): string =>
    `${cado2BackendUrl}/admin/supporting-documents/${encodeSegment(id)}${action ? `/${action}` : ""}`,
  // Support plans (D155): Admins pick the products; the wizard reads them in quote settings.
  adminSupportPlans: `${cado2BackendUrl}/admin/support-plans`,
  // Volume discounts (D169): Admins set each product's quantity tiers and ceilings.
  adminVolumeDiscounts: `${cado2BackendUrl}/admin/volume-discounts`,
  adminVolumeDiscountChanges: `${cado2BackendUrl}/admin/volume-discounts/changes`,
  adminVolumeDiscount: (id: number): string => `${cado2BackendUrl}/admin/volume-discounts/${encodeSegment(id)}`,
  // Particular products of the quote's price book, e.g. the support plans' (D155).
  productsByIds: (currency: string, pricebookId: string, ids: readonly string[]): string =>
    `${cado2BackendUrl}/products?${new URLSearchParams({ currency, pricebookId, ids: ids.join(","), limit: String(Math.max(ids.length, 1)) }).toString()}`,
  // Pricing formulas (D81): read by AMs and Admins; changed by Admins.
  pricingFormulas: `${cado2BackendUrl}/pricing-formulas`,
  adminPricingFormula: (productId: string): string =>
    `${cado2BackendUrl}/admin/pricing-formulas/${encodeSegment(productId)}`,
  pricingFormulaTry: `${cado2BackendUrl}/admin/pricing-formulas/try`,
  pricingFormulaVersions: (productId: string): string =>
    `${cado2BackendUrl}/admin/pricing-formulas/${encodeSegment(productId)}/versions`,
  // The formula editor's product list: every quote currency, a page at a time.
  pricingFormulaProducts: (search: string, limit: number, offset: number): string =>
    `${cado2BackendUrl}/admin/pricing-formulas/products?${new URLSearchParams({
      ...(search ? { search } : {}),
      limit: String(limit),
      offset: String(offset),
    }).toString()}`,
};

// ---------------------------------------------------------------------------
// Engagement App — the legacy Allocations and Travel apps merged into One WSO2
// (Finance → Engagement App, and its pages under Me). Its own Go backend, the
// Engagement App Backend, configured with the version segment included. Unset
// means "not connected": the pages say so and make no requests. Gated as a
//
//
// Paths are finance-tools apps/engagement-app/backend/openapi.yaml (0.2.0).
export const engagementAppBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_ENGAGEMENT_APP_BACKEND_URL ?? "",
);

export function isEngagementAppBackendConfigured(): boolean {
  return Boolean(engagementAppBackendUrl);
}

export type EngagementQueryParams = Record<string, string | number | boolean | readonly (string | number)[] | undefined>;

/**
 * A query string from the set entries of `params`, with its leading "?", or "".
 * Multi-value filters are repeated parameters (`?status=New&status=Updated`),
 * as the spec asks.
 */
function engagementQuery(params: EngagementQueryParams): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      for (const v of value) if (v !== "") q.append(key, String(v));
    } else {
      q.set(key, String(value));
    }
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

const ea = (path: string, params?: EngagementQueryParams): string =>
  `${engagementAppBackendUrl}${path}${params ? engagementQuery(params) : ""}`;

export const engagementServiceUrls = {
  // The caller's privilege ids per legacy app, the agent's agency and the work
  // queues. Decides the rail and every route; the backend re-checks each call.
  userInfo: ea("/user-info"),
  referenceData: ea("/reference-data"),
  orgStructure: ea("/org-structure"),
  accounts: (search: string, limit = 8): string => ea("/accounts", { search, limit }),
  accountOpportunities: (accountId: string, engagementTypeId?: number): string =>
    ea(`/accounts/${encodeSegment(accountId)}/opportunities`, { engagementTypeId }),
  campaigns: (search: string): string => ea("/campaigns", { search, limit: 20 }),
  employees: (search: string, limit = 20): string => ea("/employees", { search, limit }),
  dashboard: ea("/dashboard"),
  /** Global search: up to `limit` hits per kind of record, for the kinds the caller may open. */
  search: (q: string, limit: number): string => ea("/search", { q, limit }),
  // An explicit empty `sections` is the widget catalogue alone: the date and the widgets, with no section computed.
  dashboardCatalogue: `${engagementAppBackendUrl}/dashboard?sections=`,
  /** The dashboard with only these sections (a widget the caller turned on that is not on by default). */
  dashboardSections: (sections: readonly string[]): string => ea("/dashboard", { sections: sections.join(",") }),
  travelCosts: (params: EngagementQueryParams): string => ea("/dashboard/travel-costs", params),
  travelCostTransactions: (params: EngagementQueryParams): string => ea("/dashboard/travel-costs/transactions", params),
  allocationsToday: (params: EngagementQueryParams): string => ea("/dashboard/allocations-today", params),
  myOverview: ea("/me/overview"),
  myAllocations: (params: EngagementQueryParams = {}): string => ea("/me/allocations", params),
  myTravelRequests: (params: EngagementQueryParams = {}): string => ea("/me/travel-requests", params),
  myVisas: (params: EngagementQueryParams = {}): string => ea("/me/visas", params),
  myTravelDocuments: ea("/me/travel-documents"),
  myPassports: ea("/me/passports"),
  engagements: (params: EngagementQueryParams = {}): string => ea("/engagements", params),
  engagementFacets: (segment: string): string => ea("/engagements/facets", { segment }),
  engagement: (id: string): string => ea(`/engagements/${encodeSegment(id)}`),
  engagementRequestStatus: (id: string): string => ea(`/engagements/${encodeSegment(id)}/request-status`),
  engagementStatus: (id: string): string => ea(`/engagements/${encodeSegment(id)}/engagement-status`),
  engagementApprove: (id: string): string => ea(`/engagements/${encodeSegment(id)}/approve`),
  engagementAllocations: (id: string): string => ea(`/engagements/${encodeSegment(id)}/allocations`),
  allocationTimeline: (params: EngagementQueryParams): string => ea("/allocation-timeline", params),
  approvals: (params: EngagementQueryParams): string => ea("/approvals", params),
  allocations: (params: EngagementQueryParams = {}): string => ea("/allocations", params),
  allocationStatus: (id: string): string => ea(`/allocations/${encodeSegment(id)}/status`),
  teamAllocations: (params?: EngagementQueryParams): string => ea("/team-allocations", params),
  teamAllocation: (id: string): string => ea(`/team-allocations/${encodeSegment(id)}`),
  teamAllocationsBulkValidate: ea("/team-allocations/bulk/validate"),
  teamAllocationsBulk: ea("/team-allocations/bulk"),
  travelRequests: (params: EngagementQueryParams = {}): string => ea("/travel-requests", params),
  travelRequest: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}`),
  visaOptions: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}/visa-options`),
  perDiems: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}/per-diems`),
  perDiem: (job: string, id: string): string => ea(`/travel-requests/${encodeSegment(job)}/per-diems/${encodeSegment(id)}`),
  tripInvoices: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}/invoices`),
  travelCards: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}/travel-cards`),
  jobCostSummary: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}/cost-summary`),
  tripExpenses: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}/expenses`),
  tripPayments: (job: string): string => ea(`/travel-requests/${encodeSegment(job)}/per-diem-payments`),
  invoices: (params: EngagementQueryParams = {}): string => ea("/invoices", params),
  invoicesApprove: ea("/invoices/approve"),
  invoicesReject: ea("/invoices/reject"),
  invoicesPush: ea("/invoices/push"),
  invoicesResync: ea("/invoices/resync"),
  perDiemPayments: (params: EngagementQueryParams = {}): string => ea("/per-diem-payments", params),
  perDiemPayment: (id: string): string => ea(`/per-diem-payments/${encodeSegment(id)}`),
  paymentsPush: ea("/per-diem-payments/push"),
  paymentsResync: ea("/per-diem-payments/resync"),
  netSuiteSyncFailures: (params: EngagementQueryParams = {}): string => ea("/netsuite-sync-failures", params),
  report: (report: "consultant-allocations" | "invoices" | "per-diem-payments", params: EngagementQueryParams = {}): string =>
    ea(`/reports/${report}`, params),
  visas: (params: EngagementQueryParams = {}): string => ea("/visas", params),
  visa: (id: string): string => ea(`/visas/${encodeSegment(id)}`),
  visaImage: (id: string): string => ea(`/visas/${encodeSegment(id)}/image`),
  travelDocuments: (params: EngagementQueryParams = {}): string => ea("/travel-documents", params),
  travelDocument: (id: string): string => ea(`/travel-documents/${encodeSegment(id)}`),
  travelDocumentImage: (id: string): string => ea(`/travel-documents/${encodeSegment(id)}/image`),
  travellerPassports: (email: string): string => ea(`/travellers/${encodeSegment(email)}/passports`),
  roleSettings: (app: "allocations" | "travel"): string => ea(`/role-settings/${encodeSegment(app)}`),
  rolePrivileges: (app: "allocations" | "travel", roleId: string): string =>
    ea(`/role-settings/${encodeSegment(app)}/roles/${encodeSegment(roleId)}/privileges`),
  allocationTypes: (params?: EngagementQueryParams): string => ea("/settings/allocation-types", params),
  allocationType: (id: string): string => ea(`/settings/allocation-types/${encodeSegment(id)}`),
  budgetPreview: (params: EngagementQueryParams): string => ea("/budgets/preview", params),
  budgetSummary: (year?: number): string => ea("/budgets/summary", { year }),
  budgetYears: ea("/budgets/years"),
  budgetLineRequests: ea("/budgets/line-requests"),
  budgetLines: (year?: number, includeRetired?: boolean): string => ea("/budgets/lines", { year, includeRetired: includeRetired || undefined }),
  budgetLine: (id: number): string => ea(`/budgets/lines/${id}`),
  budgetRules: ea("/budgets/allocation-type-rules"),
  budgetApprovals: (params: EngagementQueryParams): string => ea("/budgets/approvals", params),
  allocationBudgetApproval: (allocationId: string): string => ea(`/budgets/allocations/${encodeSegment(allocationId)}/approval`),
  budgetReadiness: ea("/budgets/readiness"),
  budgetLeadershipApprovers: ea("/budgets/leadership-approvers"),
} as const;

export const salesBackendUrl: string = window.config?.ONE_WSO2_REVOPS_BACKEND_URL ?? "";

export function isSalesBackendConfigured(): boolean {
  return Boolean(salesBackendUrl);
}

export const salesServiceUrls = {
  // Employee profile + privileges. The privileges array is what useSalesGate
  // reads to tell a meet-app ADMIN from an ordinary TEAM member.
  userInfo: `${salesBackendUrl}/user-info`,
  // The regions the region filter offers. A bare string list, not objects.
  regions: `${salesBackendUrl}/regions`,
  // The meeting list. Every filter is a query parameter and paging is
  // server-side, so the caller passes limit/offset rather than slicing a
  // full list client-side — see buildMeetingsUrl below.
  meetings: `${salesBackendUrl}/meetings`,
  // Drive files attached to one meeting's calendar event: the recording, and
  // whatever else was attached. Returns links, never file content.
  attachments: (meetingId: number): string =>
    `${salesBackendUrl}/meetings/${meetingId}/attachments`,
  // One meeting, for the detail page. The list endpoint cannot serve a direct link: it is
  // paged and filtered, so the meeting asked for may be on no page the caller would fetch.
  meetingById: (meetingId: number): string => `${salesBackendUrl}/meetings/${meetingId}`,
  // The conversation as timed, speaker-attributed lines — what a synchronised transcript
  // is built from. 404 when the meeting predates the transcript resource name being stored,
  // in which case there is only the Drive document.
  //
  // These three take an optional part id: a call holds a recording, transcript and smart
  // notes for each time one was started, listed on the meeting. Without one, the backend
  // serves the first.
  transcript: (meetingId: number, transcriptId?: number): string =>
    withPart(`${salesBackendUrl}/meetings/${meetingId}/transcript`, "transcriptId", transcriptId),
  // Gemini's notes, as plain text. Meet writes these only as a Google Doc.
  smartNotes: (meetingId: number, smartNoteId?: number): string =>
    withPart(`${salesBackendUrl}/meetings/${meetingId}/smart-notes`, "smartNoteId", smartNoteId),
  // A signed, time-limited URL for streaming this meeting's recording. The URL it returns
  // points at drive-service, NOT here — streaming is deliberately not this backend's job.
  // 404 means either playback isn't configured or no recording is attached yet; the two
  // are distinguished by the message, and neither is an error worth a banner.
  playback: (meetingId: number, recordingId?: number): string =>
    withPart(`${salesBackendUrl}/meetings/${meetingId}/playback`, "recordingId", recordingId),
};

/** Adds a part id as a query parameter, or leaves the URL as it is without one. */
function withPart(url: string, name: string, partId: number | undefined): string {
  return partId === undefined ? url : `${url}?${name}=${partId}`;
}

/**
 * Build the meetings URL with only the filters that are actually set.
 *
 * The backend rejects `searchString` combined with `host` or `title` with a
 * 400, so this app only ever sends `searchString` — the one search box maps to
 * it, and the narrower two are deliberately not exposed.
 *
 * Omitted rather than sent empty: a blank `region` or `searchString` would
 * filter on the empty string rather than mean "no filter".
 */
export function buildMeetingsUrl(params: {
  searchString?: string | null;
  region?: string | null;
  endTime?: string | null;
  /** `"echo"` for add-on-registered meetings only; omitted for every meeting. */
  source?: "echo" | null;
  limit: number;
  offset: number;
}): string {
  const qs = new URLSearchParams();
  if (params.searchString?.trim()) qs.set("searchString", params.searchString.trim());
  if (params.region?.trim()) qs.set("region", params.region.trim());
  if (params.endTime?.trim()) qs.set("endTime", params.endTime.trim());
  if (params.source) qs.set("source", params.source);
  qs.set("limit", String(params.limit));
  qs.set("offset", String(params.offset));
  return `${salesServiceUrls.meetings}?${qs.toString()}`;
}

// Smart Search — Sales → Library, the plain-language search over Flight Deck's content. It is served by
// the Flight Deck backend, which re-checks every result against what the caller may see in Flight Deck, so
// nothing is filtered here. The base URL includes its version segment. Unset means "not connected":
// the page says so and makes no requests.
export const smartSearchBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_SMART_SEARCH_BACKEND_URL ?? "",
);

export function isSmartSearchBackendConfigured(): boolean {
  return Boolean(smartSearchBackendUrl);
}

export const smartSearchServiceUrls = {
  // Without the generated answer when `includeAnswer` is false, so the matching documents can show
  // first. The query is encoded by hand: a comma left raw is read by the backend as a list separator.
  search: (userQuery: string, includeAnswer: boolean): string =>
    `${smartSearchBackendUrl}/smart-search?userQuery=${encodeURIComponent(userQuery)}&includeAnswer=${includeAnswer}`,
  // Writes a short message from the results of a search, all of them together.
  compose: (): string => `${smartSearchBackendUrl}/smart-search/compose`,
};

// Section ids -1 and -3 are the backend's own: what's new in the last month, and suggestions from what
// the caller viewed and searched for.
export const flightDeckServiceUrls = {
  whatsNew: (): string => `${smartSearchBackendUrl}/contents?sectionId=-1`,
  forYou: (): string => `${smartSearchBackendUrl}/contents?sectionId=-3`,
  trending: (): string => `${smartSearchBackendUrl}/trending-contents`,
  recentlyViewed: (limit: number): string => `${smartSearchBackendUrl}/users/me/recently-viewed?limit=${limit}`,
  mustReads: (limit: number, offset: number): string => `${smartSearchBackendUrl}/must-reads?limit=${limit}&offset=${offset}`,
  smartSearchUnindexed: (): string => `${smartSearchBackendUrl}/smart-search/unindexed`,
  smartSearchRetry: (contentId: number): string => `${smartSearchBackendUrl}/smart-search/documents/${contentId}/retry-index`,
  smartSearchStatus: (query: { contentType?: string; contentSubtype?: string; status?: string; page: number; count: number }): string => {
    const params = new URLSearchParams({ page: String(query.page), count: String(query.count) });
    if (query.contentType) params.set("contentType", query.contentType);
    if (query.contentSubtype) params.set("contentSubtype", query.contentSubtype);
    if (query.status) params.set("status", query.status);
    return `${smartSearchBackendUrl}/smart-search/backfill-status?${params.toString()}`;
  },
  smartSearchIndexAll: (query: { contentType?: string; contentSubtype?: string; maxCount?: number; retryFailed?: boolean }): string => {
    const params = new URLSearchParams();
    if (query.contentType) params.set("contentType", query.contentType);
    if (query.contentSubtype) params.set("contentSubtype", query.contentSubtype);
    if (query.maxCount) params.set("maxCount", String(query.maxCount));
    if (query.retryFailed) params.set("retryFailed", "true");
    const text = params.toString();
    return `${smartSearchBackendUrl}/smart-search/backfill-index-all${text ? `?${text}` : ""}`;
  },
  // The custom buttons of one content (GET), and adding one (POST), removing one (DELETE), changing one (PATCH). The
  // number in the PATCH path is the button's own id, though the path says "contents".
  contentButtons: (contentId: number): string => `${smartSearchBackendUrl}/contents/${contentId}/custom-buttons`,
  customButtons: (): string => `${smartSearchBackendUrl}/custom-buttons`,
  customButton: (buttonId: number): string => `${smartSearchBackendUrl}/custom-buttons/${buttonId}`,
  updateCustomButton: (buttonId: number): string => `${smartSearchBackendUrl}/contents/${buttonId}/custom-buttons`,
  mustRead: (contentId: number): string => `${smartSearchBackendUrl}/contents/${contentId}/must-read`,
  testimonials: (): string => `${smartSearchBackendUrl}/testimonials`,
  // One page of My Board: the caller's pinned contents, or the Essentials section (id -4).
  boardPinned: (limit: number, offset: number): string => `${smartSearchBackendUrl}/contents/pinned?limit=${limit}&offset=${offset}`,
  boardEssentials: (limit: number, offset: number): string => `${smartSearchBackendUrl}/contents?sectionId=-4&limit=${limit}&offset=${offset}`,
  sectionContents: (sectionId: number, limit: number): string => `${smartSearchBackendUrl}/contents?sectionId=${sectionId}&limit=${limit}&offset=0`,
  comments: (contentId: number): string => `${smartSearchBackendUrl}/comments?contentId=${contentId}`,
  postComment: (): string => `${smartSearchBackendUrl}/comments`,
  comment: (commentId: number): string => `${smartSearchBackendUrl}/comments/${commentId}`,
  likers: (contentId: number): string => `${smartSearchBackendUrl}/contents/${contentId}/likes`,
  // A POST that only reads: the search text goes in the body.
  employeeSearch: (): string => `${smartSearchBackendUrl}/employees/search`,
  tags: (): string => `${smartSearchBackendUrl}/tags`,
  // DELETE hides a tag from the list for everyone; POST /tags (the address above) adds one: { tagName }.
  tag: (tagName: string): string => `${smartSearchBackendUrl}/tags/${encodeURIComponent(tagName)}`,
  // A POST that only reads. The backend takes the text, or the tags, in the query string.
  searchByText: (text: string): string => `${smartSearchBackendUrl}/search-content?userInput=${encodeURIComponent(text)}`,
  filterByTags: (tags: string[]): string => `${smartSearchBackendUrl}/filter-content?${tags.map((t) => `inputTags=${encodeURIComponent(t)}`).join("&")}`,
  // Sales journeys: one per product. The journey and its stages, a stage's written sections (PUT replaces them all), and the stage order (PUT).
  journeyProducts: (): string => `${smartSearchBackendUrl}/products`,
  journeyProduct: (code: string): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}`,
  journey: (code: string): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}/journey`,
  journeyProductContents: (code: string, limit: number, offset: number): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}/contents?limit=${limit}&offset=${offset}`,
  journeyStages: (code: string): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}/journey/stages`,
  journeyStage: (code: string, stageKey: string): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}/journey/stages/${encodeURIComponent(stageKey)}`,
  journeyStageItems: (code: string, stageKey: string): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}/journey/stages/${encodeURIComponent(stageKey)}/items`,
  journeyStageSections: (code: string, stageKey: string): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}/journey/stages/${encodeURIComponent(stageKey)}/sections`,
  journeyStageOrder: (code: string): string => `${smartSearchBackendUrl}/products/${encodeURIComponent(code)}/journey/stages/order`,
  routes: (): string => `${smartSearchBackendUrl}/routes`,
  route: (routeId: number): string => `${smartSearchBackendUrl}/routes/${routeId}`,
  // PATCH moves pages (with the pages under them) under another page: { newParentId, routeIds }.
  reparentRoutes: (): string => `${smartSearchBackendUrl}/routes/reparent`,
  sections: (): string => `${smartSearchBackendUrl}/sections`,
  section: (sectionId: number): string => `${smartSearchBackendUrl}/sections/${sectionId}`,
  testimonial: (id: number): string => `${smartSearchBackendUrl}/testimonials/${id}`,
  page: (routePath: string): string => `${smartSearchBackendUrl}/routes?routePath=${encodeURIComponent(routePath)}`,
  pageSections: (routePath: string, limit: number): string => `${smartSearchBackendUrl}/routes/sections?limit=${limit}&offset=0&routePath=${encodeURIComponent(routePath)}`,
  sectionPage: (sectionId: number, limit: number, offset: number): string => `${smartSearchBackendUrl}/contents?sectionId=${sectionId}&limit=${limit}&offset=${offset}`,
  // What the caller may do in Flight Deck, as numbers; 537 means Sales admin.
  privileges: (): string => `${smartSearchBackendUrl}/employee-privileges`,
  adminContents: (query: { search: string; status: string; area: string; limit: number; offset: number; contentId?: number }): string => {
    const params = new URLSearchParams({ limit: String(query.limit), offset: String(query.offset) });
    if (query.contentId !== undefined) params.set("contentId", String(query.contentId));
    if (query.search) params.set("search", query.search);
    if (query.status) params.set("status", query.status);
    if (query.area) params.set("area", query.area);
    return `${smartSearchBackendUrl}/admin/contents?${params.toString()}`;
  },
  contents: (): string => `${smartSearchBackendUrl}/contents`,
  content: (contentId: number): string => `${smartSearchBackendUrl}/contents/${contentId}`,
  transcriptLink: (contentId: number): string => `${smartSearchBackendUrl}/contents/${contentId}/transcript-link`,
  homeLayout: (): string => `${smartSearchBackendUrl}/home-layout`,
  // basedOn: when the layout the admin started from was published ("none" when nothing was); the backend refuses a publish if a newer one exists.
  publishHomeLayout: (basedOn: string): string => `${smartSearchBackendUrl}/admin/home-layout?basedOn=${encodeURIComponent(basedOn)}`,
  // The Home quick links and cards that go when that page, section or content is deleted.
  homeUsage: (kind: "routeId" | "sectionId" | "contentId", id: number): string => `${smartSearchBackendUrl}/admin/home-usage?${kind}=${id}`,
  // Sales journeys: the products and one product's published journey (anyone), and the admin side of the same.
  generatedJourneyProducts: (): string => `${smartSearchBackendUrl}/journey/products`,
  generatedJourneyProduct: (routeId: number): string => `${smartSearchBackendUrl}/journey/products/${routeId}`,
  adminJourney: (routeId: number): string => `${smartSearchBackendUrl}/admin/journey/products/${routeId}`,
  adminJourneySections: (routeId: number): string => `${smartSearchBackendUrl}/admin/journey/products/${routeId}/sections`,
  adminJourneyOrder: (routeId: number): string => `${smartSearchBackendUrl}/admin/journey/products/${routeId}/order`,
  adminJourneySection: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}`,
  adminJourneyContents: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/contents`,
  adminJourneyGenerate: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/generate`,
  adminJourneyPublish: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/publish`,
  adminJourneyUnpublish: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/unpublish`,
  adminJourneySize: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/size`,
  adminJourneySummarize: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/summarize`,
  adminJourneyMedia: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/media`,
  adminJourneyDraft: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/draft`,
  adminJourneyUndo: (sectionId: number): string => `${smartSearchBackendUrl}/admin/journey/sections/${sectionId}/undo`,
  pin: (): string => `${smartSearchBackendUrl}/users/me/pinned-contents`,
  unpin: (contentId: number): string => `${smartSearchBackendUrl}/users/me/pinned-contents/${contentId}`,
  // The backend flips the caller's like each time this is called.
  toggleLike: (contentId: number): string => `${smartSearchBackendUrl}/contents/${contentId}/likes`,
  events: (): string => `${smartSearchBackendUrl}/analytics/events`,
  // One card by its part, or every total at once with no part. `query` starts with "?".
  analytics: (part: string, query: string): string => `${smartSearchBackendUrl}/analytics/summary${part ? `/${part}` : ""}${query}`,
  analyticsRoutes: (): string => `${smartSearchBackendUrl}/analytics/routes`,
  appInfo: (): string => `${smartSearchBackendUrl}/app-info`,
  verifyPreview: (url: string): string => `${smartSearchBackendUrl}/verify-preview?url=${encodeURIComponent(url)}`,
};

// Finance MIS backend (digiops-finance/apps/mis) — the ARR service. The port
// replaces the MIS frontend only; the Ballerina services are untouched.
//
// MIS has two more services, Flash and Admin, and neither is configured here:
// they serve only the Flash Dashboard (its P&L, forecasts and comments), which
// stays in the MIS app.
//
// Three things differ from every sibling above, all of them load-bearing:
//
//  1. /user-info lives on this service and answers with both of MIS's numbers
//     in one array — 987 (ARR) and 789 (Flash) — of which only 987 means
//     anything here (arr-backend service.bal:55-69; misTypes.ts).
//
//  2. The version segment belongs to the configured URL, not to the builders,
//     because it differs by environment: production ends /v1, staging ends
//     /v1.0.
//
//  3. Trailing slashes are stripped, as they are for marketing-ops. The
//     configured value ends in a path-like version segment, which is exactly
//     the kind of value an operator pastes with a slash on the end; unstripped
//     it yields `//user-info` and whether that 404s is up to the gateway.
//
// Prefer the *.wso2.com vanity URL over the *.choreoapis.dev one Choreo
// advertises beside it. The CSP in vite.config.ts's connect-src allows both.
export const misArrBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_MIS_ARR_BACKEND_URL ?? "",
);

export function isMisArrConfigured(): boolean {
  return Boolean(misArrBackendUrl);
}

export const misArrServiceUrls = {
  // Privileges for both dashboards, plus the employee's display fields.
  // Drives useMisGate.
  userInfo: `${misArrBackendUrl}/user-info`,
  // Every option list the filter bar's menus are made of, in one response —
  // and the Portfolio feature flag. A plain GET, so the URL is the key.
  appConfigs: `${misArrBackendUrl}/app-configs`,
  // A read that takes a filter body, so it is a POST — which makes the React
  // Query key the body rather than the URL. See §6 of the port spec.
  arrSummary: `${misArrBackendUrl}/arr-summary`,
  // The customer book as at one date, behind the Software/Cloud Customers
  // table. A POST for the same reason, and one call per column. NOT the same
  // endpoint as the drill-down dialog's `/arr-summary/customers`, despite both
  // returning customers — this one is the table's rows.
  accounts: `${misArrBackendUrl}/accounts`,
  // Bookings, discount and net bookings by placement year, for Top Line's Discounts
  // Provided tab. The service refuses it to anyone outside its role list and while the
  // tab is switched off, so a 403 or 404 here is an answer, not an absence of data.
  discountSummary: `${misArrBackendUrl}/opportunities/discount-summary`,
  // The customers behind ONE figure in a Build — the drill-down dialog. Takes
  // the clicked row and column in its body, so one call per opened figure.
  drillDownCustomers: `${misArrBackendUrl}/arr-summary/customers`,
  // Exit ARR as at one date, split by business unit within each region. One
  // call per column, like the two above. Its body carries the Sales Region /
  // Sub Region cut, so the two cuts are two cache entries.
  regionExit: `${misArrBackendUrl}/arr-summary/region-exit`,
  // The same balance without the regional split — one `BuType` per column.
  buExit: `${misArrBackendUrl}/arr-summary/bu-exit`,
  // The Region Summary's other view: each region's MOVEMENT over the column
  // rather than its balance at the end of it. Its body carries the reader's
  // unit selection, which is what makes it the one summary a Unit tab reaches.
  regionMetrics: `${misArrBackendUrl}/arr-summary/region-metrics`,
  // ARR ANALYSIS ONLY, despite the name reading like a Build endpoint. It
  // answers with a bare `decimal` rather than a record — one figure, not a
  // table — and nothing under the source's `arrDashboard/` calls it. It backs
  // the summary above the account table here, and ticket 14's partner-model and
  // per-industry breakdowns, which are this same body asked repeatedly.
  exitArrSearch: `${misArrBackendUrl}/exit-arr/search`,
  // The opportunities behind ONE account on the Software/Cloud Customers
  // table. The only MIS read that is a GET with query parameters rather than a
  // POST carrying a filter body — so it is the only one whose URL is its own
  // cache key. Takes `accountId` and `endDate`, and nothing else.
  opportunities: `${misArrBackendUrl}/opportunities`,
};

// ---------------------------------------------------------------------------
// MEDDPICC backend (digiops-sales echo-backend). A separate service from the
// meet-app backend above: it reads the same meetings, analyses their
// transcripts and proposes the Opportunity's MEDDPICC Gate fields, which an
// AM approves before they are written to Salesforce. See the MEDDPICC
// contract, §3.6, for every route below.
//
// Blank means "not connected", as for every other key in this file: Deals
// shows the not-connected state and Meetings leaves the MEDDPICC column out.
export const echoBackendUrl: string = (window.config?.ONE_WSO2_ECHO_BACKEND_URL ?? "").replace(
  /\/+$/,
  "",
);

export function isEchoBackendConfigured(): boolean {
  return Boolean(echoBackendUrl);
}

export const echoServiceUrls = {
  // The Gate definitions, with picklist options from the live Salesforce describe.
  gates: `${echoBackendUrl}/gates`,
  // Coverage for many meetings in one call — the meetings table asks for its visible page.
  meetingCoverage: `${echoBackendUrl}/meetings/coverage`,
  // Queues a new extraction run for one meeting. 202, no body worth reading.
  reanalyse: (meetingId: number): string => `${echoBackendUrl}/meetings/${meetingId}/reanalyse`,
  deals: `${echoBackendUrl}/deals`,
  deal: (opportunityId: string): string =>
    `${echoBackendUrl}/deals/${encodeURIComponent(opportunityId)}`,
  // What happened on the deal through Echo, newest first.
  dealHistory: (opportunityId: string): string =>
    `${echoBackendUrl}/deals/${encodeURIComponent(opportunityId)}/history`,
  approve: (opportunityId: string): string =>
    `${echoBackendUrl}/deals/${encodeURIComponent(opportunityId)}/approve`,
  rejectProposal: (opportunityId: string, fieldKey: string): string =>
    `${echoBackendUrl}/deals/${encodeURIComponent(opportunityId)}/proposals/${encodeURIComponent(fieldKey)}/reject`,
  moveStage: (opportunityId: string): string =>
    `${echoBackendUrl}/deals/${encodeURIComponent(opportunityId)}/move-stage`,
  includeCalls: (opportunityId: string): string =>
    `${echoBackendUrl}/deals/${encodeURIComponent(opportunityId)}/include-calls`,
  // Ask AI: a question about the opportunity, answered from it and the Library passages sent.
  ask: (opportunityId: string): string =>
    `${echoBackendUrl}/deals/${encodeURIComponent(opportunityId)}/ask`,
  // Echo stats, for Sales admins only (anyone else gets 403): usage, calls, deal progress,
  // quiet deals, AM decisions, Salesforce completeness and Claude usage over the last `days`
  // (7, 30 or 90).
  adminStats: (days: number): string => `${echoBackendUrl}/admin/stats?days=${days}`,
  // POST, but a READ: live Salesforce details of many opportunities and accounts in one
  // call — the calls list asks for every id on its visible page.
  salesforceContext: `${echoBackendUrl}/salesforce/context`,
  // The Echo scope of the calls list, filtered and paged on the server; see buildEchoCallsUrl.
  calls: `${echoBackendUrl}/calls`,
  // What the calls list can be filtered by. `q` narrows the accounts and opportunities
  // offered (the top matches by name), for the search-as-you-type picker.
  callFilters: (q: string): string =>
    `${echoBackendUrl}/calls/filters${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`,
};

/**
 * The Echo calls list URL with only the filters that are set. Every filter repeats (any of
 * its values matches); the filters together all have to. An account matches the call's own
 * account or its opportunity's.
 */
export function buildEchoCallsUrl(params: {
  page: number;
  pageSize: number;
  owners: string[];
  regions: string[];
  types: string[];
  accounts: string[];
  opportunities: string[];
  /** `YYYY-MM-DD`, inclusive. */
  from: string | null;
  to: string | null;
  q: string | null;
}): string {
  const qs = new URLSearchParams();
  qs.set("page", String(params.page));
  qs.set("pageSize", String(params.pageSize));
  params.owners.forEach((owner) => qs.append("owner", owner));
  params.regions.forEach((region) => qs.append("region", region));
  params.types.forEach((type) => qs.append("type", type));
  params.accounts.forEach((account) => qs.append("account", account));
  params.opportunities.forEach((opportunity) => qs.append("opportunity", opportunity));
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  return `${echoServiceUrls.calls}?${qs.toString()}`;
}

/**
 * The deal list URL with only the filters that are set.
 *
 * `hideClosed` is always sent, because the backend's default is not this
 * screen's to assume.
 */
export function buildDealsUrl(params: {
  search?: string | null;
  owner?: string | null;
  stage?: string | null;
  hideClosed: boolean;
  /** My deals: only the signed-in user's own (the backend reads who from the token). */
  mine?: boolean;
  /** Only deals whose account is in this Sales Region, e.g. "EU". */
  region?: string | null;
}): string {
  const qs = new URLSearchParams();
  if (params.mine) qs.set("mine", "true");
  if (params.region?.trim()) qs.set("region", params.region.trim());
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.owner?.trim()) qs.set("owner", params.owner.trim());
  if (params.stage?.trim()) qs.set("stage", params.stage.trim());
  qs.set("hideClosed", String(params.hideClosed));
  return `${echoServiceUrls.deals}?${qs.toString()}`;
}

// Swag Store — employees spend O2C coins on WSO2 swag. Its own backend,
// configured with the version segment included and no `/api` prefix after it.
// Unset means "not connected": the store's pages say so and make no requests.
// Gated as a whole by the `swagStore` preview flag as well (previewFeatures.ts).
export const swagStoreBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_SWAG_STORE_BACKEND_URL ?? "",
);

/** Whether the Swag Store backend URL is set. */
export function isSwagStoreBackendConfigured(): boolean {
  return Boolean(swagStoreBackendUrl);
}

/** Every shopper endpoint of the Swag Store backend. Path parameters are encoded here. */
export const swagStoreServiceUrls = {
  /** The caller, their store roles and employee status. 403 `not_wso2` outside WSO2. */
  me: `${swagStoreBackendUrl}/users/me`,
  /** The caller's coin wallets, default first. Never cached by the backend. */
  wallets: `${swagStoreBackendUrl}/wallets`,
  categories: `${swagStoreBackendUrl}/categories`,
  /** Active products; filters, sort and paging go in the query string. */
  products: `${swagStoreBackendUrl}/products`,
  product: (slug: string): string => `${swagStoreBackendUrl}/products/${encodeURIComponent(slug)}`,
  cart: `${swagStoreBackendUrl}/cart`,
  /** Item count only, for the top-bar badge. */
  cartSummary: `${swagStoreBackendUrl}/cart/summary`,
  cartLines: `${swagStoreBackendUrl}/cart/lines`,
  cartLine: (id: string): string => `${swagStoreBackendUrl}/cart/lines/${encodeURIComponent(id)}`,
  pickupOffices: `${swagStoreBackendUrl}/pickup-offices`,
  /** POST, but a read: prices the cart for an office and wallet, and stores nothing. */
  quotes: `${swagStoreBackendUrl}/quotes`,
  /** GET lists the caller's orders; POST places one (needs an Idempotency-Key header). */
  orders: `${swagStoreBackendUrl}/orders`,
  order: (orderNo: string): string => `${swagStoreBackendUrl}/orders/${encodeURIComponent(orderNo)}`,
  /** Retries the payment of a PENDING_PAYMENT order with its same reference. */
  orderPayments: (orderNo: string): string =>
    `${swagStoreBackendUrl}/orders/${encodeURIComponent(orderNo)}/payments`,
  stockAlerts: `${swagStoreBackendUrl}/stock-alerts`,
  stockAlert: (id: string): string => `${swagStoreBackendUrl}/stock-alerts/${encodeURIComponent(id)}`,
  /** The store team's endpoints. The backend checks the caller's store role on every one. */
  admin: {
    /** Counts per role: catalog for catalog managers, orders for fulfilment ops. */
    dashboard: `${swagStoreBackendUrl}/admin/dashboard`,
    /** POST with filters, so search text never goes into a URL. `Accept: text/csv` exports the same rows. */
    ordersSearch: `${swagStoreBackendUrl}/admin/orders/search`,
    /** CSV reports over paid orders: POSTs, so an e-mail address never goes into a URL. */
    report: (name: "product-sales" | "user-purchases" | "top-spenders"): string =>
      `${swagStoreBackendUrl}/admin/reports/${name}`,
    order: (orderNo: string): string => `${swagStoreBackendUrl}/admin/orders/${encodeURIComponent(orderNo)}`,
    orderNotes: (orderNo: string): string =>
      `${swagStoreBackendUrl}/admin/orders/${encodeURIComponent(orderNo)}/notes`,
    pickupOffices: `${swagStoreBackendUrl}/admin/pickup-offices`,
    /** HR's office list; pickup offices are picked from it. */
    hrOffices: `${swagStoreBackendUrl}/admin/hr-offices`,
    pickupOffice: (id: string): string => `${swagStoreBackendUrl}/admin/pickup-offices/${encodeURIComponent(id)}`,
    products: `${swagStoreBackendUrl}/admin/products`,
    product: (id: string): string => `${swagStoreBackendUrl}/admin/products/${encodeURIComponent(id)}`,
    removalImpact: (id: string): string =>
      `${swagStoreBackendUrl}/admin/products/${encodeURIComponent(id)}/removal-impact`,
    productOptions: (id: string): string => `${swagStoreBackendUrl}/admin/products/${encodeURIComponent(id)}/options`,
    /** Pending stock alerts per variant, most wanted first. */
    demand: `${swagStoreBackendUrl}/admin/demand`,
    /** POST one photo as multipart/form-data (view + file). */
    productImages: (id: string): string => `${swagStoreBackendUrl}/admin/products/${encodeURIComponent(id)}/images`,
    productVariant: (id: string, variantId: string): string =>
      `${swagStoreBackendUrl}/admin/products/${encodeURIComponent(id)}/variants/${encodeURIComponent(variantId)}`,
    stockMovements: (variantId: string): string =>
      `${swagStoreBackendUrl}/admin/variants/${encodeURIComponent(variantId)}/stock-movements`,
    categories: `${swagStoreBackendUrl}/admin/categories`,
  },
};

// Rewards — employees claim coins for activities, with evidence, and follow the
// claims. Its own backend, configured with the version segment included and no
// `/api` prefix after it. Unset means "not connected": Rewards' pages say so and
// make no requests. Gated as a whole by the `rewards` preview flag as well
// (previewFeatures.ts).
export const rewardsBackendUrl: string = stripTrailingSlashes(
  window.config?.ONE_WSO2_REWARDS_BACKEND_URL ?? "",
);

/** Whether the Rewards backend URL is set. */
export function isRewardsBackendConfigured(): boolean {
  return Boolean(rewardsBackendUrl);
}

/** The path segment of each kind of catalog item in the admin routes. */
export type RewardsCatalogSegment = "categories" | "subcategories" | "activities";

/** Every endpoint of the Rewards backend. Path parameters are encoded here. */
export const rewardsServiceUrls = {
  /** The caller and what HR says about them. 403 `not_wso2` outside WSO2. */
  me: `${rewardsBackendUrl}/users/me`,
  /** The caller's yearly limits; `?year=` picks the year. */
  limits: `${rewardsBackendUrl}/users/me/limits`,
  /** The launch date, the claim window and every activity. Cached by the browser for five minutes. */
  catalog: `${rewardsBackendUrl}/catalog`,
  /** The caller's own wallets, default first. Never cached by the backend. */
  wallets: `${rewardsBackendUrl}/wallets`,
  /** Organizer search; `?q=` needs at least three characters. */
  employees: `${rewardsBackendUrl}/employees`,
  /** POST one evidence file as multipart/form-data. */
  evidence: `${rewardsBackendUrl}/evidence`,
  /** DELETE one of the caller's uploads that no claim has taken. */
  evidenceFile: (id: string): string => `${rewardsBackendUrl}/evidence/${encodeURIComponent(id)}`,
  /** GET lists the caller's claims; POST sends one. */
  claims: `${rewardsBackendUrl}/claims`,
  /** One of the caller's claims, whole, with its evidence and history. */
  claim: (claimNo: string): string => `${rewardsBackendUrl}/claims/${encodeURIComponent(claimNo)}`,
  /** POST withdraws a waiting claim. */
  claimWithdrawal: (claimNo: string): string =>
    `${rewardsBackendUrl}/claims/${encodeURIComponent(claimNo)}/withdrawal`,
  /** The waiting claims routed to the caller; any signed-in WSO2 employee may ask, and it may be empty. */
  approvalsQueue: `${rewardsBackendUrl}/approvals/queue`,
  /** Every waiting claim but the caller's own. People Operations only: 403 for anyone else. */
  approvalsWaiting: `${rewardsBackendUrl}/approvals/waiting`,
  /** The claims the caller approved or rejected, newest decision first; any signed-in WSO2 employee may ask. */
  approvalsDecided: `${rewardsBackendUrl}/approvals/decided`,
  /**
   * One claim as its approver sees it, with the claimant. Any signed-in WSO2 employee may ask, but the backend
   * answers 404 for a claim the caller may not open: People Operations may open any claim but their own, and
   * otherwise only the approver it was routed to, or the one who decided it, may. A claim of the caller's own
   * is a 403 `own_claim`.
   */
  approvalClaim: (claimNo: string): string => `${rewardsBackendUrl}/approvals/claims/${encodeURIComponent(claimNo)}`,
  /**
   * POST approves a waiting claim the caller may decide, with the version they saw, and answers at once with the
   * claim APPROVED and its payment PENDING: the backend's retry job pays it within a minute.
   */
  approvalApproval: (claimNo: string): string =>
    `${rewardsBackendUrl}/approvals/claims/${encodeURIComponent(claimNo)}/approval`,
  /** POST rejects a waiting claim the caller may decide, with the version they saw and a reason. */
  approvalRejection: (claimNo: string): string =>
    `${rewardsBackendUrl}/approvals/claims/${encodeURIComponent(claimNo)}/rejection`,
  /**
   * The payments of approved claims, for People Operations: `?status=PENDING|FAILED|PAID&limit=&offset=`. With no
   * status, the open ones (PENDING and FAILED). Anyone else is a 403.
   */
  adminPayments: `${rewardsBackendUrl}/admin/payments`,
  /**
   * POST `{}` queues the claim's payment for the retry job, which pays it within a minute, and answers 200 at once
   * with the payment as it stands (still FAILED, or PENDING). 409 `already_paid` or `payment_in_progress` when it is
   * not theirs to retry. People Operations only.
   */
  adminPaymentRetry: (claimNo: string): string =>
    `${rewardsBackendUrl}/admin/payments/${encodeURIComponent(claimNo)}/retry`,
  /** The treasury wallet Rewards pays from, its balance and whether it is low. People Operations only. */
  adminTreasury: `${rewardsBackendUrl}/admin/treasury`,
  /** The whole catalog for its managers: retired items too, each with its version. Catalog Managers only. */
  adminCatalog: `${rewardsBackendUrl}/admin/catalog`,
  /** The catalog's change history, newest first; `?entityType=&entityId=&limit=&offset=`. Catalog Managers only. */
  adminCatalogAudit: `${rewardsBackendUrl}/admin/catalog/audit`,
  /** POST adds a category at the end of the shelf. */
  adminCategories: `${rewardsBackendUrl}/admin/categories`,
  /** POST adds a sub-category at the end of its category. */
  adminSubcategories: `${rewardsBackendUrl}/admin/subcategories`,
  /** POST adds an activity at the end of its sub-category. */
  adminActivities: `${rewardsBackendUrl}/admin/activities`,
  /** PUT replaces the item's fields; DELETE removes it (`?version=`). */
  adminCatalogItem: (segment: RewardsCatalogSegment, id: string): string =>
    `${rewardsBackendUrl}/admin/${segment}/${encodeURIComponent(id)}`,
  /** POST `{direction}` swaps the item with the sibling before or after it. Names no version. */
  adminCatalogMove: (segment: RewardsCatalogSegment, id: string): string =>
    `${rewardsBackendUrl}/admin/${segment}/${encodeURIComponent(id)}/move`,
  /** POST `{version}` takes the item off the claim form. */
  adminCatalogRetirement: (segment: RewardsCatalogSegment, id: string): string =>
    `${rewardsBackendUrl}/admin/${segment}/${encodeURIComponent(id)}/retirement`,
  /** POST `{version}` puts a retired item back on the claim form. */
  adminCatalogRestoration: (segment: RewardsCatalogSegment, id: string): string =>
    `${rewardsBackendUrl}/admin/${segment}/${encodeURIComponent(id)}/restoration`,
};

// Novera, WSO2's digital assistant: the agent orchestrator, called directly
// with the user's token. Independent of every One WSO2 app backend.
export const noveraUrl: string = (window.config?.ONE_WSO2_NOVERA_URL ?? "").replace(/\/+$/, "");

export function isNoveraConfigured(): boolean {
  return Boolean(noveraUrl);
}

export const noveraUrls = {
  // POST { message, session_id?, context: { channel, timezone } }
  chat: `${noveraUrl}/chat`,
};

// Ask Novera over the orchestrator's WebSocket (/chat/ws) instead of POST /chat:
// progress lines while it works, no gateway request timeout. Off unless the
// deployment says true; when the socket can't be opened, questions go over REST.
export const noveraWebSocketEnabled: boolean = window.config?.ONE_WSO2_NOVERA_WEBSOCKET === true;

// The WebSocket endpoint's own URL, when the deployment gives Novera's socket a
// separate (wss://) endpoint; empty means "derive it from ONE_WSO2_NOVERA_URL".
export const noveraWebSocketUrl: string = (window.config?.ONE_WSO2_NOVERA_WS_URL ?? "").trim();
