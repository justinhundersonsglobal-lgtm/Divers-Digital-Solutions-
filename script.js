const SUPABASE_URL = "https://zvemxzmyskrnwwaxflbe.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_T4g6mbnopJHYWbjRQ75e8g_DWNw66JH";
let supabasePromise;
let currentUser = null;
let currentRole = null;
let clientBookings = [];
let clientProjects = [];

function getSupabase() {
  if (!supabasePromise) {
    supabasePromise = import("https://esm.sh/@supabase/supabase-js@2")
      .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY));
  }
  return supabasePromise;
}

const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector("#nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  const closeMobileMenu = () => {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  };
  nav.querySelectorAll("a, button").forEach(item => item.addEventListener("click", closeMobileMenu));
  document.addEventListener("click", event => {
    if (nav.classList.contains("open") && !nav.contains(event.target) && !toggle.contains(event.target)) {
      closeMobileMenu();
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMobileMenu();
  });
}
const portfolioFilters = document.querySelectorAll(".portfolio-filter");
const portfolioCards = document.querySelectorAll(".portfolio-card");
portfolioFilters.forEach(filter => {
  filter.addEventListener("click", () => {
    const selected = filter.dataset.filter || "all";
    portfolioFilters.forEach(button => {
      const active = button === filter;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    portfolioCards.forEach(card => {
      const show = selected === "all" || card.dataset.category === selected;
      card.hidden = !show;
    });
  });
});

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

const modal = document.querySelector("#auth-modal");
const openAuth = document.querySelector("#open-auth");
const closeAuth = document.querySelector("#close-auth");
const authForm = document.querySelector("#auth-form");
const authMessage = document.querySelector("#auth-message");
const authNameWrap = document.querySelector("#auth-name-wrap");
const authPhoneWrap = document.querySelector("#auth-phone-wrap");
const authSubmit = document.querySelector("#auth-submit");
const logoutButton = document.querySelector("#auth-logout");
const navSignout = document.querySelector("#nav-signout");
const dashboard = document.querySelector("#client-dashboard");
let authMode = "login";

function showAuth() {
  modal?.classList.add("open");
  modal?.setAttribute("aria-hidden", "false");
  if (authMessage) authMessage.textContent = "";
}
function hideAuth() {
  modal?.classList.remove("open");
  modal?.setAttribute("aria-hidden", "true");
}

// Show the sign-in / account creation welcome panel immediately on arrival.
// Visitors can close it and continue exploring the public landing page.
showAuth();
document.querySelector("#bottom-account")?.addEventListener("click", () => openAuth?.click());
openAuth?.addEventListener("click", () => {
  if (!currentUser) return showAuth();
  const target = currentRole === "admin"
    ? document.querySelector("#admin-dashboard")
    : dashboard;
  target?.scrollIntoView({ behavior: "smooth" });
});
async function signOutUser() {
  try {
    const supabase = await getSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    currentUser = null;
    currentRole = null;
    if (dashboard) dashboard.hidden = true;
    const adminDashboard = document.querySelector("#admin-dashboard");
    if (adminDashboard) adminDashboard.hidden = true;
    window.diversShowPage?.("home");
    openAuth.textContent = "Client login";
    if (navSignout) navSignout.hidden = true;
    if (logoutButton) logoutButton.hidden = true;
    showAuth();
    authMode = "login";
    document.querySelector('.auth-tab[data-mode="login"]')?.click();
    authMessage.textContent = "You have signed out.";
  } catch (error) {
    if (authMessage) authMessage.textContent = "Could not sign out: " + error.message;
    showAuth();
  }
}
navSignout?.addEventListener("click", signOutUser);
logoutButton?.addEventListener("click", signOutUser);
closeAuth?.addEventListener("click", hideAuth);
modal?.addEventListener("click", event => { if (event.target === modal) hideAuth(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") hideAuth(); });

document.querySelectorAll(".auth-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    authMode = tab.dataset.mode;
    document.querySelectorAll(".auth-tab").forEach(item => item.classList.toggle("active", item === tab));
    authNameWrap.hidden = authMode !== "signup";
    authPhoneWrap.hidden = authMode !== "signup";
    authNameWrap.querySelector("input").required = authMode === "signup";
    authSubmit.textContent = authMode === "signup" ? "Create account" : "Sign in";
    authForm.querySelector('[name="password"]').autocomplete = authMode === "signup" ? "new-password" : "current-password";
    authMessage.textContent = "";
  });
});

authForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(authForm).entries());
  authSubmit.disabled = true;
  authSubmit.textContent = authMode === "signup" ? "Creating account…" : "Signing in…";
  authMessage.textContent = "";
  try {
    const supabase = await getSupabase();
    if (authMode === "signup") {
      const { data: result, error } = await supabase.auth.signUp({
        email: data.email.trim(),
        password: data.password,
        options: { data: { full_name: data.full_name.trim(), phone: (data.phone || "").trim() } }
      });
      if (error) throw error;
      authMessage.textContent = result.session
        ? "Your account has been created and you are signed in."
        : "Account created. Check your email for the confirmation link, then return here to sign in.";
      if (result.session) {
        await refreshAuthState(result.session.user);
        hideAuth();
      }
    } else {
      const { data: result, error } = await supabase.auth.signInWithPassword({
        email: data.email.trim(), password: data.password
      });
      if (error) throw error;
      await refreshAuthState(result.user);
      authMessage.textContent = "Signed in successfully.";
      hideAuth();
    }
  } catch (error) {
    authMessage.textContent = error.message || "Something went wrong. Please try again.";
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = authMode === "signup" ? "Create account" : "Sign in";
  }
});

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function makeDocumentNumber(prefix) { const stamp = new Date().toISOString().slice(0,10).replaceAll('-', ''); const suffix = crypto.randomUUID().slice(0,8).toUpperCase(); return prefix + '-' + new Date().getFullYear() + '-' + stamp + '-' + suffix; }
function money(value) {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 2 }).format(amount);
}
function dateText(value) {
  return value ? new Date(value).toLocaleDateString("en-KE", { year: "numeric", month: "short", day: "numeric" }) : "Not set";
}
function showList(id, items, formatter, emptyText = "Nothing here yet.") {
  const target = document.querySelector("#" + id);
  if (!target) return;
  target.innerHTML = items.length ? items.map(formatter).join("") : '<p class="portal-empty">' + escapeHtml(emptyText) + '</p>';
}

function updateClientDocumentNotifications(quotations, invoices, bookings, user) {
  const panel = document.querySelector("#client-notification-panel");
  const items = document.querySelector("#client-notification-items");
  const count = document.querySelector("#client-notification-count");
  if (!panel || !items || !count) return;
  const docs = [];
  (quotations || []).forEach(item => {
    const booking = (bookings || []).find(row => row.id === item.booking_id) || {};
    const printable = {
      number: item.quote_number || "Quotation",
      total: money(item.total),
      amount: Number(item.total || 0),
      deposit: money(Number(item.total || 0) * 0.5),
      balance: money(Number(item.total || 0) * 0.5),
      valid: item.valid_until ? dateText(item.valid_until) : "Not specified",
      issued: dateText(item.created_at),
      client: user.user_metadata?.full_name || user.user_metadata?.name || user.email || "Client",
      email: user.email || "",
      phone: user.user_metadata?.phone || "",
      service: booking.service_description || "Agreed services",
      booking: String(item.booking_id || "").slice(0, 8)
    };
    docs.push({ date: item.created_at || "", title: "Quotation · " + (item.quote_number || "New quotation"), amount: money(item.total), button: '<button type="button" class="button primary document-download-bar" data-print-quotation="' + encodeURIComponent(JSON.stringify(printable)) + '">Download quotation PDF ↓</button>' });
  });
  (invoices || []).forEach(item => {
    const booking = (bookings || []).find(row => row.id === item.booking_id) || {};
    const fullAmount = (booking.service_description || "").match(/KSh\s*([\d,]+)/i)?.[1] || "";
    const printable = {
      number: item.invoice_number || "Invoice",
      amount: money(item.amount),
      description: booking.service_description || "Agreed services",
      client: user.user_metadata?.full_name || user.user_metadata?.name || user.email || "Client",
      email: user.email || "",
      phone: user.user_metadata?.phone || "",
      balance: money(Math.max(0, Number((booking.service_description || "").match(/KSh\s*([\d,]+)/i)?.[1]?.replace(/,/g,"") || 0) - Number(item.amount || 0))),
      booking: String(item.booking_id || "").slice(0, 8),
      issued: dateText(item.created_at),
      due: dateText(item.due_date),
      isDeposit: /Social Media Management/i.test(booking.service_description || ""),
      fullAmount
    };
    docs.push({ date: item.created_at || "", title: "Startup invoice · " + (item.invoice_number || "New invoice"), amount: money(item.amount) + " due", button: '<button type="button" class="button primary document-download-bar" data-print-invoice="' + encodeURIComponent(JSON.stringify(printable)) + '">Download invoice PDF ↓</button>' });
  });
  docs.sort((a,b) => new Date(b.date || 0) - new Date(a.date || 0));
  const visible = docs.slice(0, 8);
  count.textContent = String(visible.length);
  count.hidden = visible.length === 0;
  items.innerHTML = visible.length ? visible.map(doc => '<article class="client-notification-item"><strong>' + escapeHtml(doc.title) + '</strong><span>' + escapeHtml(doc.amount) + '</span><small>' + dateText(doc.date) + '</small>' + doc.button + '</article>').join("") : '<p class="portal-empty">No new documents yet. When Divers receives your booking, your quotation and invoice will appear here.</p>';
}
document.querySelector("#client-notification-panel")?.addEventListener("click", event => {
  const quoteButton = event.target.closest("[data-print-quotation]");
  const invoiceButton = event.target.closest("[data-print-invoice]");
  try {
    if (quoteButton) printQuotationDocument(JSON.parse(decodeURIComponent(quoteButton.dataset.printQuotation)));
    if (invoiceButton) printInvoiceDocument(JSON.parse(decodeURIComponent(invoiceButton.dataset.printInvoice)));
  } catch { alert("This document could not be opened. Please refresh your dashboard and try again."); }
});
document.querySelector("#client-notification-toggle")?.addEventListener("click", () => {
  const button = document.querySelector("#client-notification-toggle");
  const panel = document.querySelector("#client-notification-panel");
  if (!button || !panel) return;
  const opening = panel.hidden;
  panel.hidden = !opening;
  button.setAttribute("aria-expanded", String(opening));
});
document.addEventListener("click", event => {
  const wrap = document.querySelector(".client-notification-wrap");
  const panel = document.querySelector("#client-notification-panel");
  const button = document.querySelector("#client-notification-toggle");
  if (wrap && panel && !wrap.contains(event.target)) {
    panel.hidden = true;
    button?.setAttribute("aria-expanded", "false");
  }
});

async function refreshAuthState(user) {
  if (!user) return;
  currentUser = user;
  const supabase = await getSupabase();
  openAuth.textContent = "My account";
  logoutButton.hidden = false;
  if (dashboard) dashboard.hidden = false;
  const { data: profile } = await supabase.from("profiles").select("full_name,role").eq("id", user.id).maybeSingle();
  const displayName = profile?.full_name || user.user_metadata?.full_name || user.email;
  const welcome = document.querySelector("#portal-welcome");
  if (welcome) welcome.textContent = "Welcome, " + displayName + ". Your account is connected.";
  const memberCard = document.querySelector("#client-membership-card");
  if (memberCard && profile?.role !== "admin" && user.email?.toLowerCase() !== "justinhundersonsglobal@gmail.com") {
    let hash = 2166136261;
    for (const char of String(user.id || "")) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
    const clientId = "DVS-" + (hash >>> 0).toString(36).toUpperCase().padStart(7, "0").slice(-7);
    const memberSince = user.created_at ? new Date(user.created_at).toLocaleDateString("en-KE", {day:"numeric",month:"short",year:"numeric"}) : "Member";
    memberCard.innerHTML = '<div class="membership-card-top"><img src="divers-logo.svg" alt="Divers Digital Solutions"><span>CLIENT MEMBERSHIP</span></div><div class="membership-card-main"><small>PROUD MEMBER</small><strong>' + escapeHtml(displayName) + '</strong><div class="membership-id-row"><span><small>CLIENT ID</small><b>' + clientId + '</b></span><button type="button" class="membership-copy" data-copy-client-id="' + clientId + '">Copy ID</button></div></div><div class="membership-card-foot"><span>MEMBER SINCE ' + escapeHtml(memberSince.toUpperCase()) + '</span><span>STRATEGY · CREATIVITY · VISIBILITY</span></div><button type="button" class="membership-download" data-download-membership data-client-id="' + clientId + '" data-client-name="' + escapeHtml(displayName) + '" data-member-since="' + escapeHtml(memberSince) + '">Download membership card PDF ↓</button>';
    memberCard.hidden = false;
    if (!memberCard.dataset.copyBound) {
      memberCard.addEventListener("click", async event => {
        const downloadButton = event.target.closest("[data-download-membership]");
        if (downloadButton) {
          downloadMembershipCardPdf({id:downloadButton.dataset.clientId,name:downloadButton.dataset.clientName,since:downloadButton.dataset.memberSince});
          return;
        }
        const button = event.target.closest("[data-copy-client-id]");
        if (!button) return;
        try {
          await navigator.clipboard.writeText(button.dataset.copyClientId);
          button.textContent = "Copied ✓";
          setTimeout(() => { button.textContent = "Copy ID"; }, 1800);
        } catch {
          button.textContent = button.dataset.copyClientId;
        }
      });
      memberCard.dataset.copyBound = "true";
    }
  }
  // The email fallback keeps the admin panel visible if profile-row reading is temporarily blocked by RLS. Booking data remains protected by Supabase admin policies.
  const isAdmin = profile?.role === "admin" || user.email?.toLowerCase() === "justinhundersonsglobal@gmail.com";
  currentRole = isAdmin ? "admin" : (profile?.role || "client");
  if (dashboard) dashboard.hidden = isAdmin;
  const adminDashboard = document.querySelector("#admin-dashboard");
  if (adminDashboard) adminDashboard.hidden = !isAdmin;
  openAuth.textContent = isAdmin ? "Admin dashboard" : "My account";
  if (navSignout) navSignout.hidden = false;
  if (isAdmin) await loadAdminDashboard(supabase);
  else await loadClientDashboard(supabase, user);
  window.diversShowPage?.("account");
}

const ADMIN_STATUSES = ["received","under_review","quotation_sent","awaiting_deposit","confirmed","in_progress","awaiting_review","revision","completed","closed","declined"];

async function loadAdminDashboard(supabase) {
  const list = document.querySelector("#admin-bookings");
  const summary = document.querySelector("#admin-summary");
  if (list) list.innerHTML = '<p class="portal-empty">Loading bookings…</p>';
  const { data: bookings, error } = await supabase
    .from("bookings").select("*").order("created_at", { ascending: false });
  if (error) {
    if (list) list.textContent = "Could not load bookings: " + error.message;
    return;
  }
  const rows = bookings || [];
  const clientIds = [...new Set(rows.map(item => item.client_id).filter(Boolean))];
  let clientNames = new Map();
  if (clientIds.length) {
    const { data: profiles } = await supabase.from("profiles")
      .select("*").in("id", clientIds);
    clientNames = new Map((profiles || []).map(profile => [profile.id, profile.full_name || profile.name || "Client"]));
    window.diversClientProfiles = new Map((profiles || []).map(profile => [profile.id, profile]));
  }
  if (summary) summary.innerHTML =
    '<div class="admin-stat"><strong>' + rows.length + '</strong><span>Total bookings</span></div>' +
    '<div class="admin-stat"><strong>' + rows.filter(x => !["completed","closed","declined"].includes(x.status)).length + '</strong><span>Active requests</span></div>' +
    '<div class="admin-stat"><strong>' + rows.filter(x => x.status === "received").length + '</strong><span>New requests</span></div>';
  if (!list) return;
  list.innerHTML = rows.length ? rows.map(item =>
    '<article class="admin-booking" data-booking-id="' + escapeHtml(item.id) + '" data-client-name="' + escapeHtml(clientNames.get(item.client_id) || "Name unavailable") + '" data-status="' + escapeHtml(item.status || "") + '" data-search="' + escapeHtml([item.service_description, clientNames.get(item.client_id), item.client_id, item.id].join(" ")) + '">' +
      '<div class="admin-booking-main"><strong>' + escapeHtml(item.service_description || "Service booking") + '</strong>' +
      '<small>Client: ' + escapeHtml(clientNames.get(item.client_id) || "Name unavailable") + '</small>' +
      '<small>Client ID: ' + escapeHtml(item.client_id || "Unavailable") + '</small>' +
      '<small>Booking: ' + escapeHtml(String(item.id).slice(0,8)) + ' · ' + dateText(item.created_at) + '</small></div>' +
      '<label>Update status<select class="admin-status" aria-label="Booking status">' +
      ADMIN_STATUSES.map(status => '<option value="' + status + '"' + (item.status === status ? ' selected' : '') + '>' + status.replaceAll("_"," ") + '</option>').join("") +
      '</select></label><small class="admin-feedback" role="status"></small></article>'
  ).join("") : '<p class="portal-empty">No bookings have been submitted yet.</p>';
  filterAdminBookings();
  const bookingSelect = document.querySelector("#admin-project-booking");
  if (bookingSelect) bookingSelect.innerHTML = '<option value="">Choose a booking</option>' + rows.filter(item => !["closed","declined"].includes(item.status)).map(item => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml((clientNames.get(item.client_id) || "Client") + " — " + (item.service_description || "Service booking") + " (#" + String(item.id).slice(0,8) + ")") + '</option>').join("");
  const quotationBookingSelect = document.querySelector("#admin-quotation-booking");
  if (quotationBookingSelect) {
    quotationBookingSelect.innerHTML = '<option value="">Choose a booking</option>' + rows.filter(item => !["closed","declined"].includes(item.status)).map(item => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml((clientNames.get(item.client_id) || "Client") + " — " + (item.service_description || "Service booking") + " (#" + String(item.id).slice(0,8) + ")") + '</option>').join("");
  }
  const invoiceBookingSelect = document.querySelector("#admin-invoice-booking");
  if (invoiceBookingSelect) {
    invoiceBookingSelect.innerHTML = '<option value="">Choose a booking</option>' + rows.filter(item => !["closed","declined"].includes(item.status)).map(item => '<option value="' + escapeHtml(item.id) + '" data-client="' + escapeHtml(clientNames.get(item.client_id) || "Client") + '" data-service="' + escapeHtml(item.service_description || "Service booking") + '">' + escapeHtml((clientNames.get(item.client_id) || "Client") + " — " + (item.service_description || "Service booking") + " (#" + String(item.id).slice(0,8) + ")") + '</option>').join("");
    updateInvoicePreview();
  }
  const messageBookingSelect = document.querySelector("#admin-message-booking");
  if (messageBookingSelect) messageBookingSelect.innerHTML = '<option value="">Choose a client booking</option>' + rows.map(item => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml((clientNames.get(item.client_id) || "Client") + " — " + (item.service_description || "Service booking") + " (#" + String(item.id).slice(0,8) + ")") + '</option>').join("");
  await loadAdminMessages(supabase, rows, clientNames);
  await loadAdminReceiptControls(supabase, rows, clientNames);
  const projectList = document.querySelector("#admin-project-list");
  const projectResult = await supabase.from("projects").select("*").order("created_at", { ascending: false });
  if (projectList) {
    if (projectResult.error) projectList.innerHTML = '<p class="portal-empty">Could not load projects: ' + escapeHtml(projectResult.error.message) + '</p>';
    else projectList.innerHTML = (projectResult.data || []).length ? projectResult.data.map(project =>
      '<article class="admin-project" data-project-id="' + escapeHtml(project.id) + '"><div><strong>' + escapeHtml(project.project_name || "Project") + '</strong><small>Booking #' + escapeHtml(String(project.booking_id || "").slice(0,8)) + ' · Due ' + dateText(project.due_date) + '</small></div>' +
      '<label>Stage<select class="admin-project-status">' + ["Planning","In progress","Client review","Completed","On hold"].map(stage => '<option value="' + stage + '"' + ((project.status || "Planning") === stage ? " selected" : "") + '>' + stage + '</option>').join("") + '</select></label>' +
      '<label>Progress <span class="progress-value">' + Math.max(0,Math.min(100,Number(project.progress || 0))) + '%</span><input class="admin-project-progress" type="range" min="0" max="100" step="5" value="' + Math.max(0,Math.min(100,Number(project.progress || 0))) + '" /></label><small class="admin-project-feedback" role="status"></small></article>'
    ).join("") : '<p class="portal-empty">No projects yet. Create the first project from a client booking above.</p>';
  }
}

function filterAdminBookings() {
  const query = (document.querySelector("#admin-search")?.value || "").trim().toLowerCase();
  const status = document.querySelector("#admin-filter-status")?.value || "";
  document.querySelectorAll("#admin-bookings .admin-booking").forEach(card => {
    const matchesText = (card.dataset.search || "").toLowerCase().includes(query);
    const matchesStatus = !status || card.dataset.status === status;
    card.hidden = !(matchesText && matchesStatus);
  });
}

// Keep the admin invoice preview synchronized with the form.
function updateInvoicePreview() {
  const form = document.querySelector("#admin-invoice-form");
  if (!form) return;
  const selected = form.querySelector("#admin-invoice-booking")?.selectedOptions?.[0];
  const value = name => form.elements.namedItem(name)?.value || "";
  const set = (id, text) => { const node = document.querySelector(id); if (node) node.textContent = text; };
  const amount = Number(value("amount") || 0);
  const formatted = new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount);
  set("#preview-invoice-number", "Generated automatically on creation");
  set("#preview-client", selected?.dataset.client || "Select a client booking");
  set("#preview-service", selected?.dataset.service || "Service description will appear here");
  set("#preview-description", selected?.dataset.service || "Agreed services");
  set("#preview-booking", selected?.value ? selected.value.slice(0,8) : "—");
  set("#preview-issued", new Date().toLocaleDateString("en-KE"));
  set("#preview-due", value("due_date") ? new Date(value("due_date") + "T00:00:00").toLocaleDateString("en-KE") : "Not set");
  set("#preview-amount", formatted);
  set("#preview-total", formatted);
}
document.querySelector("#admin-invoice-form")?.addEventListener("input", updateInvoicePreview);
document.querySelector("#admin-invoice-form")?.addEventListener("change", updateInvoicePreview);
updateInvoicePreview();

// Admin quotation creation. The client portal reads these fields from the quotations table.
document.querySelector("#admin-quotation-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const feedback = document.querySelector("#admin-quotation-feedback");
  const submit = form.querySelector('button[type="submit"]');
  const data = Object.fromEntries(new FormData(form).entries());
  submit.disabled = true;
  feedback.textContent = "Preparing quotation…";
  try {
    const supabase = await getSupabase();
    const { data: booking, error: bookingError } = await supabase.from("bookings")
      .select("id").eq("id", data.booking_id).single();
    if (bookingError) throw bookingError;
    const { error: quoteError } = await supabase.from("quotations").insert({
      booking_id: booking.id,
      quote_number: makeDocumentNumber("DVS-QT"),
      total: Number(data.total),
      status: "Sent",
      valid_until: data.valid_until || null
    });
    if (quoteError) throw quoteError;
    const { error: statusError } = await supabase.from("bookings")
      .update({ status: "quotation_sent" }).eq("id", booking.id);
    if (statusError) throw statusError;
    feedback.textContent = "Quotation sent to the client's dashboard. The booking status has been updated.";
    form.reset();
    await loadAdminDashboard(supabase);
  } catch (error) {
    feedback.textContent = "Could not send quotation: " + (error.message || "Check quotation table permissions and fields.");
  } finally {
    submit.disabled = false;
  }
});

// Admin invoice creation. Client-side PDF output uses the browser print dialog.
document.querySelector("#admin-invoice-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const feedback = document.querySelector("#admin-invoice-feedback");
  const data = Object.fromEntries(new FormData(form).entries());
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  feedback.textContent = "Creating invoice…";
  try {
    const supabase = await getSupabase();
    const { data: booking, error: bookingError } = await supabase.from("bookings")
      .select("id,client_id").eq("id", data.booking_id).single();
    if (bookingError) throw bookingError;
    const { error } = await supabase.from("invoices").insert({
      booking_id: booking.id,
      invoice_number: makeDocumentNumber("DVS-INV"),
      amount: Number(data.amount),
      due_date: data.due_date || null,
      status: "Pending"
    });
    if (error) throw error;
    feedback.textContent = "Invoice created. It will appear in the client's dashboard.";
    form.reset();
  } catch (error) {
    feedback.textContent = "Could not create invoice: " + (error.message || "Check invoice table permissions and fields.");
  } finally { submit.disabled = false; }
});

async function buildDiversPdf(kind, data) {
  try {
    const { jsPDF } = await import("https://esm.sh/jspdf@2.5.2");
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const navy = [16, 30, 56], blue = [8, 120, 223], gold = [239, 182, 61], muted = [103, 119, 141];
    const pageW = 210, margin = 18, right = pageW - margin;
    const safe = value => String(value ?? "—");
    const issueDate = safe(data.issued || dateText(new Date().toISOString()));
    const title = kind === "quotation" ? "QUOTATION" : "INVOICE";
    pdf.setFillColor(...navy); pdf.rect(0, 0, pageW, 42, "F");
    pdf.setFillColor(...blue); pdf.roundedRect(margin, 10, 19, 19, 3, 3, "F");
    pdf.setTextColor(255,255,255); pdf.setFont("helvetica","bold"); pdf.setFontSize(19); pdf.text("D", margin + 6.2, 23);
    pdf.setFontSize(17); pdf.text("DIVERS", 43, 18);
    pdf.setTextColor(112,183,255); pdf.setFontSize(9); pdf.text("DIGITAL SOLUTIONS", 43, 25);
    pdf.setTextColor(255,255,255); pdf.setFontSize(8); pdf.text("STRATEGY  |  CREATIVITY  |  VISIBILITY", 43, 32);
    pdf.setFontSize(17); pdf.text(title, right, 19, { align:"right" });
    pdf.setFontSize(8); pdf.setTextColor(220,230,242); pdf.text(safe(data.number), right, 27, { align:"right" });
    pdf.setTextColor(...navy); pdf.setFontSize(19); pdf.text(kind === "quotation" ? "Service quotation" : "Payment invoice", margin, 56);
    pdf.setFontSize(9); pdf.setTextColor(...muted); pdf.text("Prepared by Divers Digital Solutions", margin, 63);
    let y = 76;
    pdf.setFillColor(245,248,252); pdf.roundedRect(margin, y, 174, 39, 2, 2, "F");
    pdf.setFont("helvetica","bold"); pdf.setFontSize(8); pdf.setTextColor(...muted);
    pdf.text("BILL TO", margin+6, y+8);
    pdf.setFont("helvetica","bold"); pdf.setFontSize(11); pdf.setTextColor(...navy);
    pdf.text(safe(data.client || "Client"), margin+6, y+15);
    pdf.setFont("helvetica","normal"); pdf.setFontSize(8); pdf.setTextColor(...muted);
    pdf.text("Email: " + safe(data.email), margin+6, y+22);
    pdf.text("Phone: " + safe(data.phone), margin+6, y+28);
    pdf.text("Booking ref: " + safe(data.booking), 112, y+15);
    pdf.text("Date issued / sent: " + issueDate, 112, y+22);
    pdf.text((kind === "quotation" ? "Valid until: " : "Payment due: ") + safe(kind === "quotation" ? data.valid : data.due), 112, y+28);
    y += 51;
    pdf.setFillColor(...navy); pdf.rect(margin, y, 174, 10, "F");
    pdf.setTextColor(255,255,255); pdf.setFont("helvetica","bold"); pdf.setFontSize(8);
    pdf.text("DESCRIPTION", margin+5, y+6.5); pdf.text("AMOUNT (KES)", right-5, y+6.5, {align:"right"});
    y += 10;
    pdf.setTextColor(...navy); pdf.setFont("helvetica","normal"); pdf.setFontSize(9);
    const description = safe(data.description || data.service || "Agreed services");
    const descLines = pdf.splitTextToSize(description, 112);
    pdf.text(descLines, margin+5, y+8);
    pdf.setFont("helvetica","bold"); pdf.text(safe(kind === "quotation" ? data.total : data.amount).replace(/KSh\\s*/,""), right-5, y+8, {align:"right"});
    y += Math.max(20, descLines.length*5+12);
    pdf.setDrawColor(220,228,238); pdf.line(margin,y,right,y);
    if (kind === "quotation") {
      pdf.setFont("helvetica","bold"); pdf.setFontSize(13); pdf.setTextColor(...blue);
      pdf.text("TOTAL QUOTED: " + safe(data.total), right, y+12, {align:"right"});
      pdf.setFont("helvetica","normal"); pdf.setFontSize(9); pdf.setTextColor(...navy);
      pdf.text("Startup deposit required (50%): " + safe(data.deposit), margin, y+25);
      pdf.text("Remaining balance: " + safe(data.balance), margin, y+32);
      y += 43;
      pdf.setFontSize(8); pdf.setTextColor(...muted);
      pdf.text(pdf.splitTextToSize("Terms: This quotation is subject to final agreement on project scope, deliverables and schedule. The 50% startup deposit is payable to commence work. This quotation is not an invoice or proof of payment.", 174), margin, y);
    } else {
      pdf.setFont("helvetica","bold"); pdf.setFontSize(13); pdf.setTextColor(...blue);
      pdf.text("TOTAL DUE NOW: " + safe(data.amount), right, y+12, {align:"right"});
      if (data.isDeposit) {
        pdf.setFont("helvetica","normal"); pdf.setFontSize(9); pdf.setTextColor(...navy);
        pdf.text("Monthly package fee: " + safe(data.fullAmount), margin, y+24);
        pdf.text("Startup deposit (50%): " + safe(data.amount), margin, y+31);
        pdf.text("Remaining balance: " + safe(data.balance), margin, y+38);
        y += 47;
      } else y += 22;
      pdf.setFillColor(245,248,252); pdf.roundedRect(margin,y,174,30,2,2,"F");
      pdf.setFont("helvetica","bold"); pdf.setFontSize(8); pdf.setTextColor(...navy); pdf.text("PAYMENT OPTIONS", margin+5,y+7);
      pdf.setFont("helvetica","normal"); pdf.setFontSize(8); pdf.setTextColor(...muted);
      pdf.text("M-PESA Send Money: 0717 745 166  |  Till: 3627621", margin+5,y+14);
      pdf.text("Equity Paybill: 247247  |  Account: 0480185647903", margin+5,y+21);
      y += 38;
      pdf.setFontSize(8); pdf.text("This invoice is not proof of payment. A receipt is issued after payment is confirmed.", margin, y);
    }
    pdf.setDrawColor(...gold); pdf.setLineWidth(0.8); pdf.line(margin, 276, right, 276);
    pdf.setFont("helvetica","bold"); pdf.setFontSize(9); pdf.setTextColor(...navy);
    pdf.text("DIVERS DIGITAL SOLUTIONS", margin, 283);
    pdf.setFont("helvetica","normal"); pdf.setFontSize(8); pdf.setTextColor(...muted);
    pdf.text("Email: justinhundersonsglobal@gmail.com  |  Phone / WhatsApp: 0717 745 166", margin, 289);
    pdf.text("Thank you for choosing Divers Digital Solutions.", margin, 295);
    const filename = safe(data.number).replace(/[^a-z0-9-_]/gi,"_") + ".pdf";
    pdf.save(filename);
  } catch (error) {
    console.error("PDF generation failed:", error);
    alert("The PDF could not be generated. Please check your internet connection and try again.");
  }
}
async function downloadMembershipCardPdf(member) {
  try {
    const { jsPDF } = await import("https://esm.sh/jspdf@2.5.2");
    const pdf = new jsPDF({orientation:"landscape",unit:"mm",format:[100,65]});
    const navy=[16,30,56],blue=[8,120,223],gold=[239,182,61],pale=[220,230,242];
    pdf.setFillColor(...navy); pdf.roundedRect(2,2,96,61,3,3,"F");
    pdf.setFillColor(...blue); pdf.roundedRect(7,8,11,11,2,2,"F");
    pdf.setTextColor(255,255,255); pdf.setFont("helvetica","bold"); pdf.setFontSize(13); pdf.text("D",10.7,16);
    pdf.setFontSize(11); pdf.text("DIVERS",22,13);
    pdf.setTextColor(112,183,255); pdf.setFontSize(6); pdf.text("DIGITAL SOLUTIONS",22,18);
    pdf.setTextColor(...gold); pdf.setFontSize(6); pdf.text("CLIENT MEMBERSHIP",91,13,{align:"right"});
    pdf.setTextColor(...pale); pdf.setFontSize(6); pdf.text("PROUD MEMBER",8,31);
    pdf.setTextColor(255,255,255); pdf.setFontSize(12); pdf.text(pdf.splitTextToSize(String(member.name||"Client"),82),8,38);
    pdf.setTextColor(...gold); pdf.setFontSize(5.5); pdf.text("CLIENT ID",8,48);
    pdf.setTextColor(255,255,255); pdf.setFontSize(9); pdf.text(String(member.id||""),8,54);
    pdf.setTextColor(...pale); pdf.setFontSize(5); pdf.text("MEMBER SINCE "+String(member.since||"").toUpperCase(),91,48,{align:"right"});
    pdf.setDrawColor(...gold); pdf.line(8,57,92,57);
    pdf.setTextColor(...pale); pdf.setFontSize(4.5); pdf.text("STRATEGY  |  CREATIVITY  |  VISIBILITY",50,60,{align:"center"});
    pdf.save("Divers-Membership-"+String(member.id||"Client").replace(/[^a-z0-9-_]/gi,"_")+".pdf");
  } catch(error) {
    console.error("Membership card PDF failed:",error);
    alert("The membership card PDF could not be generated. Please check your internet connection and try again.");
  }
}
function printQuotationDocument(quote) { return buildDiversPdf("quotation", quote); }
function printInvoiceDocument(invoice) { return buildDiversPdf("invoice", invoice); }

document.querySelector("#portal-quotations")?.addEventListener("click", event => {
  const button = event.target.closest("[data-print-quotation]");
  if (!button) return;
  try { printQuotationDocument(JSON.parse(decodeURIComponent(button.dataset.printQuotation))); }
  catch { alert("This quotation could not be opened. Refresh the dashboard and try again."); }
});

document.querySelector("#portal-invoices")?.addEventListener("click", event => {
  const button = event.target.closest("[data-print-invoice]");
  if (!button) return;
  try { printInvoiceDocument(JSON.parse(decodeURIComponent(button.dataset.printInvoice))); }
  catch { alert("This invoice could not be opened. Refresh the dashboard and try again."); }
});
document.querySelector("#portal-invoices")?.addEventListener("click",event=>{
  const button=event.target.closest(".client-print-receipt");if(!button)return;
  try{printReceiptDocument(JSON.parse(decodeURIComponent(button.dataset.receipt)));}catch{alert("Could not open receipt. Refresh and try again.");}
});


// Admin payment register and receipt generation.
async function loadAdminReceiptControls(supabase, bookings = [], clientNames = new Map()) {
  const select=document.querySelector("#admin-payment-invoice"), list=document.querySelector("#admin-receipt-list");
  const {data:invoices,error:ie}=await supabase.from("invoices").select("id,invoice_number,amount,booking_id,status,created_at").order("created_at",{ascending:false});
  if(ie){if(list)list.textContent="Could not load invoices: "+ie.message;return;}
  const {data:payments,error:pe}=await supabase.from("payments").select("id,invoice_id,amount,receipt_number,payment_method,transaction_reference,paid_at,created_at").order("created_at",{ascending:false});
  if(pe){if(list)list.textContent="Could not load receipts. Apply supabase/receipts-migration.sql first: "+pe.message;return;}
  const paid=new Map();(payments||[]).forEach(p=>paid.set(p.invoice_id,(paid.get(p.invoice_id)||0)+Number(p.amount||0)));
  const bookingMap=new Map(bookings.map(b=>[b.id,b]));
  if(select){const open=(invoices||[]).filter(i=>Number(i.amount)>(paid.get(i.id)||0));select.innerHTML='<option value="">Choose an invoice</option>'+open.map(i=>{const b=bookingMap.get(i.booking_id),name=b?(clientNames.get(b.client_id)||"Client"):"Client",balance=Number(i.amount)-(paid.get(i.id)||0);return '<option value="'+escapeHtml(i.id)+'">'+escapeHtml((i.invoice_number||"Invoice")+" — "+name+" — balance "+money(balance))+'</option>';}).join("");}
  if(list){const byId=new Map((invoices||[]).map(i=>[i.id,i]));list.innerHTML=(payments||[]).length?(payments||[]).map(p=>{const i=byId.get(p.invoice_id),balance=Math.max(0,Number(i?.amount||0)-(paid.get(p.invoice_id)||0)),payload=encodeURIComponent(JSON.stringify({receipt:p.receipt_number,invoice:i?.invoice_number,amount:money(p.amount),method:p.payment_method,reference:p.transaction_reference,date:dateText(p.paid_at||p.created_at),balance,client:(window.diversClientProfiles?.get(bookingMap.get(i?.booking_id)?.client_id)?.full_name || window.diversClientProfiles?.get(bookingMap.get(i?.booking_id)?.client_id)?.name || "Client"),email:(window.diversClientProfiles?.get(bookingMap.get(i?.booking_id)?.client_id)?.email || ""),phone:(window.diversClientProfiles?.get(bookingMap.get(i?.booking_id)?.client_id)?.phone || ""),booking:String(i?.booking_id||"").slice(0,8)}));return '<article class="admin-receipt-item"><div><strong>'+escapeHtml(p.receipt_number||"Receipt pending")+'</strong><small>'+escapeHtml(i?.invoice_number||"Invoice")+' · '+money(p.amount)+'</small><small>'+escapeHtml(p.payment_method||"Method not recorded")+' · '+dateText(p.paid_at||p.created_at)+'</small><small>Ref: '+escapeHtml(p.transaction_reference||"Not recorded")+'</small></div><button type="button" class="button light admin-print-receipt" data-receipt="'+payload+'">Open receipt / PDF</button></article>';}).join(""):'<p class="portal-empty">No confirmed payments or receipts yet.</p>';}
}
function printReceiptDocument(r){
  const w=window.open("","_blank","width=820,height=900");if(!w){alert("Allow pop-ups to open the receipt.");return;}
  const s=v=>escapeHtml(v||"—");
  const html=['<!doctype html><html><head><meta charset="utf-8"><title>',s(r.receipt),' — Divers Digital Solutions</title><style>body{font:15px Arial;color:#172b49;margin:0;padding:42px;background:#f3f6fa}.sheet{max-width:720px;margin:auto;background:#fff;padding:48px;border:1px solid #e1e7ef}.top{display:flex;justify-content:space-between;border-bottom:3px solid #efb63d;padding-bottom:24px}.brand{font-size:24px;font-weight:800;color:#142744}.brand small{display:block;font-size:11px;color:#0878df;margin-top:5px}h1{font-size:32px;margin:34px 0 8px}.muted{color:#6b7789;font-size:13px}.details{margin:28px 0;padding:18px;background:#f5f8fc;line-height:2}.total{text-align:right;font-size:24px;font-weight:800;margin-top:25px}.foot{margin-top:55px;border-top:1px solid #e5eaf0;padding-top:18px;color:#6b7789;font-size:12px}@media print{body{background:#fff;padding:0}.sheet{border:0;padding:24px}}</style></head><body><main class="sheet"><div class="top"><div class="brand">DIVERS<small>DIGITAL SOLUTIONS</small></div><div><strong>OFFICIAL RECEIPT</strong><div class="muted">',s(r.receipt),'</div></div></div><h1>Payment received</h1><p class="muted">Divers Digital Solutions · Strategy · Creativity · Visibility</p><div class="details"><strong>Receipt number:</strong> ',s(r.receipt),'<br><strong>Client:</strong> ',s(r.client),'<br><strong>Email:</strong> ',s(r.email),'<br><strong>Phone:</strong> ',s(r.phone),'<br><strong>Invoice:</strong> ',s(r.invoice),'<br><strong>Booking reference:</strong> ',s(r.booking),'<br><strong>Payment date:</strong> ',s(r.date),'<br><strong>Payment method:</strong> ',s(r.method),'<br><strong>Transaction reference:</strong> ',s(r.reference),'</div><div class="total">Amount received: ',s(r.amount),'</div><div class="details"><strong>Outstanding invoice balance:</strong> ',s(money(r.balance)),'</div><div class="foot">This receipt confirms only the payment amount shown above. For enquiries: justinhundersonsglobal@gmail.com</div></main><script>window.onload=()=>window.print();</script></body></html>'].join("");
  w.document.write(html);w.document.close();
}
document.querySelector("#admin-payment-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,feedback=document.querySelector("#admin-payment-feedback"),data=Object.fromEntries(new FormData(form).entries()),button=form.querySelector('button[type="submit"]');button.disabled=true;feedback.textContent="Recording confirmed payment…";
  try{
    const supabase=await getSupabase(),{data:invoice,error:invoiceError}=await supabase.from("invoices").select("id,invoice_number,amount,booking_id").eq("id",data.invoice_id).single();if(invoiceError)throw invoiceError;
    const {data:prior,error:priorError}=await supabase.from("payments").select("amount").eq("invoice_id",invoice.id);if(priorError)throw priorError;
    const paidBefore=(prior||[]).reduce((sum,p)=>sum+Number(p.amount||0),0),remaining=Number(invoice.amount)-paidBefore,amount=Number(data.amount);if(!Number.isFinite(amount)||amount<=0||amount>remaining+0.00001)throw new Error("Enter an amount no more than the outstanding balance of "+money(remaining)+".");
    const receipt=makeDocumentNumber("DVS-R");
    const {error:insertError}=await supabase.from("payments").insert({invoice_id:invoice.id,amount,receipt_number:receipt,payment_method:data.payment_method,transaction_reference:data.transaction_reference.trim(),paid_at:data.paid_at,status:"confirmed"});if(insertError)throw insertError;
    const total=paidBefore+amount,status=total>=Number(invoice.amount)-0.00001?"Paid":"Partially Paid";const {error:updateError}=await supabase.from("invoices").update({status}).eq("id",invoice.id);if(updateError)throw new Error("Payment saved but invoice status needs reconciliation: "+updateError.message);
    feedback.textContent="Payment recorded. Receipt "+receipt+" issued. Balance: "+money(Number(invoice.amount)-total)+".";form.reset();await loadAdminDashboard(supabase);
  }catch(error){feedback.textContent="Could not issue receipt: "+(error.message||"Check receipt database setup and permissions.");}finally{button.disabled=false;}
});
document.querySelector("#admin-receipt-list")?.addEventListener("click",event=>{const button=event.target.closest(".admin-print-receipt");if(!button)return;try{printReceiptDocument(JSON.parse(decodeURIComponent(button.dataset.receipt)));}catch{alert("Could not open receipt. Refresh and try again.");}});


async function loadClientMessages(supabase, user) {
  const thread = document.querySelector("#client-message-thread");
  if (!thread) return;
  const { data, error } = await supabase.from("messages").select("*").eq("client_id", user.id).order("created_at", { ascending: true }).limit(100);
  if (error) { thread.innerHTML = '<p class="portal-empty">Could not load messages: ' + escapeHtml(error.message) + '</p>'; return; }
  const rows = data || [];
  thread.innerHTML = rows.length ? rows.map(message => '<article class="message-bubble ' + (message.sender_id === user.id ? "from-client" : "from-admin") + '"><strong>' + (message.sender_id === user.id ? "You" : "Divers support") + '</strong><p>' + escapeHtml(message.message) + '</p><small>' + dateText(message.created_at) + (message.is_read ? " · Read" : "") + '</small></article>').join("") : '<p class="portal-empty">No messages yet. Send a message and the Divers team will reply here.</p>';
  thread.scrollTop = thread.scrollHeight;
  const unread = rows.filter(message => message.sender_id !== user.id && !message.is_read).map(message => message.id);
  if (unread.length) await supabase.from("messages").update({ is_read: true }).in("id", unread);
}
async function loadAdminMessages(supabase, bookings = [], clientNames = new Map()) {
  const thread = document.querySelector("#admin-message-thread");
  if (!thread) return;
  const { data, error } = await supabase.from("messages").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) { thread.innerHTML = '<p class="portal-empty">Could not load messages: ' + escapeHtml(error.message) + '</p>'; return; }
  const rows = (data || []).reverse();
  const ids = [...new Set(rows.map(message => message.client_id).filter(Boolean))];
  if (ids.length && !clientNames.size) {
    const { data: profiles } = await supabase.from("profiles").select("id,full_name,name").in("id", ids);
    clientNames = new Map((profiles || []).map(profile => [profile.id, profile.full_name || profile.name || "Client"]));
  }
  thread.innerHTML = rows.length ? rows.map(message => '<article class="message-bubble ' + (message.sender_id === currentUser?.id ? "from-admin" : "from-client") + '"><strong>' + escapeHtml(clientNames.get(message.client_id) || "Client") + (message.sender_id === currentUser?.id ? " · Divers" : " · Client") + '</strong><p>' + escapeHtml(message.message) + '</p><small>' + dateText(message.created_at) + (message.is_read ? " · Read" : " · New") + '</small></article>').join("") : '<p class="portal-empty">No client messages yet.</p>';
  thread.scrollTop = thread.scrollHeight;
  const unread = rows.filter(message => message.sender_id !== currentUser?.id && !message.is_read).map(message => message.id);
  if (unread.length) await supabase.from("messages").update({ is_read: true }).in("id", unread);
}
document.querySelector("#client-message-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget, feedback = document.querySelector("#client-message-feedback"), button = form.querySelector("button[type=submit]");
  const message = String(new FormData(form).get("message") || "").trim();
  if (!message || !currentUser) return;
  button.disabled = true; feedback.textContent = "Sending…";
  try {
    const supabase = await getSupabase();
    const { error } = await supabase.from("messages").insert({ client_id: currentUser.id, sender_id: currentUser.id, message });
    if (error) throw error;
    form.reset(); feedback.textContent = "Message sent to Divers.";
    await loadClientMessages(supabase, currentUser);
  } catch (error) { feedback.textContent = "Could not send message: " + error.message; }
  finally { button.disabled = false; }
});
document.querySelector("#admin-message-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget, feedback = document.querySelector("#admin-message-feedback"), button = form.querySelector("button[type=submit]");
  const data = Object.fromEntries(new FormData(form).entries());
  const booking = clientBookings.find(item => item.id === data.booking_id);
  // Admin booking data is loaded separately; resolve the selected booking from its ID.
  button.disabled = true; feedback.textContent = "Sending reply…";
  try {
    const supabase = await getSupabase();
    const { data: bookingRow, error: bookingError } = await supabase.from("bookings").select("id,client_id").eq("id", data.booking_id).single();
    if (bookingError) throw bookingError;
    const message = String(data.message || "").trim();
    if (!message) throw new Error("Write a message first.");
    const { error } = await supabase.from("messages").insert({ client_id: bookingRow.client_id, sender_id: currentUser.id, message });
    if (error) throw error;
    form.elements.message.value = ""; feedback.textContent = "Reply sent to the client.";
    await loadAdminMessages(supabase);
  } catch (error) { feedback.textContent = "Could not send reply: " + error.message; }
  finally { button.disabled = false; }
});

// Admin project creation and progress updates.
document.querySelector("#admin-project-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const feedback = document.querySelector("#admin-project-feedback");
  const data = Object.fromEntries(new FormData(form).entries());
  try {
    const supabase = await getSupabase();
    const { data: bookingRow, error: bookingError } = await supabase.from("bookings").select("id,client_id").eq("id", data.booking_id).single();
    if (bookingError) throw bookingError;
    const { error } = await supabase.from("projects").insert({ booking_id: bookingRow.id, client_id: bookingRow.client_id, project_name: data.project_name.trim(), status: "Planning", progress: 0, due_date: data.due_date || null });
    if (error) throw error;
    feedback.textContent = "Project created. It will now appear in the client dashboard.";
    form.reset();
    await loadAdminDashboard(supabase);
  } catch (error) { feedback.textContent = "Could not create project: " + (error.message || "Please check project permissions."); }
});
document.querySelector("#admin-project-list")?.addEventListener("change", async event => {
  if (!event.target.matches(".admin-project-status,.admin-project-progress")) return;
  const card = event.target.closest("[data-project-id]");
  const feedback = card?.querySelector(".admin-project-feedback");
  if (!card || !feedback) return;
  const statusControl = card.querySelector(".admin-project-status");
  const progressControl = card.querySelector(".admin-project-progress");
  const progress = Number(progressControl.value);
  const progressLabel = card.querySelector(".progress-value");
  if (progressLabel) progressLabel.textContent = progress + "%";
  feedback.textContent = "Saving…";
  try {
    const supabase = await getSupabase();
    const { error } = await supabase.from("projects").update({ status: statusControl.value, progress }).eq("id", card.dataset.projectId);
    if (error) throw error;
    feedback.textContent = "Progress saved and client view updated.";
  } catch (error) { feedback.textContent = "Could not save: " + error.message; }
});

document.querySelector("#admin-search")?.addEventListener("input", filterAdminBookings);
document.querySelector("#admin-filter-status")?.addEventListener("change", filterAdminBookings);

document.querySelector("#admin-bookings")?.addEventListener("change", async event => {
  if (!event.target.matches(".admin-status")) return;
  const card = event.target.closest("[data-booking-id]");
  const feedback = card?.querySelector(".admin-feedback");
  if (!card || !feedback) return;
  const nextStatus = event.target.value;
  event.target.disabled = true;
  feedback.textContent = "Saving…";
  try {
    const supabase = await getSupabase();
    const { error } = await supabase.from("bookings")
      .update({ status: nextStatus }).eq("id", card.dataset.bookingId);
    if (error) throw error;
    feedback.textContent = "Status updated.";
    const summary = document.querySelector("#admin-summary");
    await loadAdminDashboard(supabase);
  } catch (error) {
    feedback.textContent = "Could not update: " + error.message;
  } finally {
    event.target.disabled = false;
  }
});

document.querySelector("#admin-export")?.addEventListener("click", () => {
  const visibleCards = [...document.querySelectorAll("#admin-bookings .admin-booking")]
    .filter(card => !card.hidden);
  if (!visibleCards.length) {
    alert("There are no bookings in the current view to export.");
    return;
  }
  const rows = [["Booking ID", "Client Name", "Client ID", "Service", "Status", "Submitted"]];
  visibleCards.forEach(card => {
    const main = card.querySelector(".admin-booking-main");
    const textLines = [...(main?.querySelectorAll("small") || [])].map(node => node.textContent.trim());
    const clientIdLine = textLines.find(line => line.startsWith("Client ID:")) || "";
    const bookingLine = textLines.find(line => line.startsWith("Booking:")) || "";
    rows.push([
      card.dataset.bookingId || "",
      card.dataset.clientName || "",
      clientIdLine.replace(/^Client ID:\s*/, ""),
      main?.querySelector("strong")?.textContent.trim() || "",
      card.dataset.status || "",
      bookingLine.split(" · ").slice(-1)[0] || ""
    ]);
  });
  const csv = rows.map(row => row.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "divers-bookings-" + new Date().toISOString().slice(0,10) + ".csv";
  link.click();
  URL.revokeObjectURL(url);
});

document.querySelector("#admin-refresh")?.addEventListener("click", async () => {
  const button = document.querySelector("#admin-refresh");
  button.disabled = true;
  try { await loadAdminDashboard(await getSupabase()); }
  finally { button.disabled = false; }
});

async function loadClientDashboard(supabase, user) {
  const loadSection = async (id, label, query, formatter, emptyText = "Nothing here yet.") => {
    const target = document.querySelector("#" + id);
    if (!target) return [];
    target.innerHTML = '<p class="portal-empty">Loading…</p>';
    try {
      const { data, error } = await query;
      if (error) throw error;
      const rows = data || [];
      showList(id, rows, formatter, emptyText);
      return rows;
    } catch (error) {
      console.error(label + " loading error:", error);
      target.innerHTML = '<p class="portal-empty">Could not load ' + escapeHtml(label) + ': ' + escapeHtml(error.message || "Unknown error") + '</p>';
      return null;
    }
  };

  clientBookings = await loadSection(
    "portal-bookings",
    "bookings",
    supabase.from("bookings").select("*").eq("client_id", user.id).order("created_at", { ascending: false }),
    item => '<div class="portal-item booking-portal-item"><strong>' + escapeHtml(item.service_description || "Service booking") + '</strong><span>Status: ' + escapeHtml(item.status || "Received") + '</span><small>Submitted: ' + dateText(item.created_at) + '</small><button type="button" class="button primary portal-pay-now" data-booking-pay="' + escapeHtml(item.id) + '">Pay now</button><small class="payment-guidance">Tap to view payment options. Please pay only after Divers confirms your quotation and deposit amount.</small></div>'
  ) || [];

  const bookingsTarget = document.querySelector("#portal-bookings");
  bookingsTarget?.addEventListener("click", event => {
    const payButton = event.target.closest("[data-booking-pay]");
    if (!payButton) return;
    latestBookingReference = payButton.dataset.bookingPay || "";
    const paymentPanel = document.querySelector("#payment-options");
    const payToggle = document.querySelector("#pay-now-toggle");
    if (paymentPanel) paymentPanel.hidden = false;
    if (payToggle) {
      payToggle.setAttribute("aria-expanded", "true");
      const arrow = payToggle.querySelector(".pay-now-arrow");
      if (arrow) arrow.textContent = "−";
    }
    document.querySelector("#cart")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const bookingIds = clientBookings.map(item => item.id);
  const quotations = await loadSection(
    "portal-quotations",
    "quotations",
    bookingIds.length ? supabase.from("quotations").select("*").in("booking_id", bookingIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    item => {
      const booking = clientBookings.find(row => row.id === item.booking_id) || {};
      const printable = {
        number: item.quote_number || "Quotation",
        total: money(item.total),
        amount: Number(item.total || 0),
        deposit: money(Number(item.total || 0) * 0.5),
        balance: money(Number(item.total || 0) - Number(item.total || 0) * 0.5),
        valid: item.valid_until ? dateText(item.valid_until) : "Not specified",
        issued: dateText(item.created_at),
        client: user.user_metadata?.full_name || user.user_metadata?.name || user.email || "Client",
        email: user.email || "",
        phone: user.user_metadata?.phone || "",
        service: booking.service_description || "Agreed services",
        booking: String(item.booking_id || "").slice(0, 8)
      };
      return '<div class="portal-item"><strong>' + escapeHtml(item.quote_number || "Quotation") + '</strong><span>Total: ' + money(item.total) + '</span><small>Status: ' + escapeHtml(item.status || "Pending") + ' · Valid until: ' + dateText(item.valid_until) + '</small><button type="button" class="button primary document-download-bar" data-print-quotation="' + encodeURIComponent(JSON.stringify(printable)) + '">Download quotation PDF ↓</button></div>';
    }
  );

  clientProjects = await loadSection(
    "portal-projects",
    "projects",
    bookingIds.length ? supabase.from("projects").select("*").in("booking_id", bookingIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    item => {
      const progress = Math.max(0, Math.min(100, Number(item.progress || 0)));
      const stages = ["Planning","In progress","Client review","Completed"];
      const activeStage = Math.max(0, stages.indexOf(item.status || "Planning"));
      return '<div class="portal-item project-tracker-item"><strong>' + escapeHtml(item.project_name || "Project") + '</strong><span class="project-stage-label">' + escapeHtml(item.status || "Planning") + ' · ' + progress + '% complete</span><div class="portal-progress" role="progressbar" aria-valuenow="' + progress + '" aria-valuemin="0" aria-valuemax="100" aria-label="Project completion"><span style="width:' + progress + '%"></span></div><div class="project-steps">' + stages.map((stage,index) => '<span class="' + (index <= activeStage ? "done" : "") + '">' + stage + '</span>').join("") + '</div><small>Target completion: ' + dateText(item.due_date) + '</small></div>';
    }
  ) || [];

  const invoices = await loadSection(
    "portal-invoices",
    "invoices",
    bookingIds.length ? supabase.from("invoices").select("*").in("booking_id", bookingIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    item => { const booking = clientBookings.find(row => row.id === item.booking_id) || {}; const fullAmount = (booking.service_description || "").match(/KSh\s*([\d,]+)/i)?.[1] || ""; const payload = encodeURIComponent(JSON.stringify({ number: item.invoice_number || "Invoice", amount: money(item.amount), description: booking.service_description || "Agreed services", client: user.user_metadata?.full_name || user.user_metadata?.name || user.email || "Client", email: user.email || "", phone: user.user_metadata?.phone || "", balance: money(Math.max(0, Number(fullAmount.replace(/,/g,"") || 0) - Number(item.amount || 0))), booking: String(item.booking_id || "").slice(0,8), issued: dateText(item.created_at), due: dateText(item.due_date), isDeposit: /Social Media Management/i.test(booking.service_description || ""), fullAmount })); return '<div class="portal-item"><strong>' + escapeHtml(item.invoice_number || "Invoice") + '</strong><span>' + money(item.amount) + '</span><small>Status: ' + escapeHtml(item.status || "Pending") + ' · Due: ' + dateText(item.due_date) + '</small><button type="button" class="button primary document-download-bar invoice-print-button" data-print-invoice="' + payload + '">Download invoice PDF ↓</button></div>'; }
  ) || [];

  const invoiceIds = invoices.map(item => item.id);
  if (invoiceIds.length) {
    const paymentsResult = await supabase.from("payments").select("*").in("invoice_id", invoiceIds);
    if (paymentsResult.error) console.error("Payments loading error:", paymentsResult.error);
    else {
      const paymentByInvoice = new Map();
      (paymentsResult.data || []).forEach(payment => paymentByInvoice.set(payment.invoice_id, (paymentByInvoice.get(payment.invoice_id) || 0) + Number(payment.amount || 0)));
      const target = document.querySelector("#portal-invoices");
      if(target) target.querySelectorAll(".portal-item").forEach((node,index)=>{
        const invoice=invoices[index];if(!invoice)return;
        (paymentsResult.data||[]).filter(p=>p.invoice_id===invoice.id&&p.receipt_number).forEach(p=>{
          const payload=encodeURIComponent(JSON.stringify({receipt:p.receipt_number,invoice:invoice.invoice_number,amount:money(p.amount),method:p.payment_method,reference:p.transaction_reference,date:dateText(p.paid_at||p.created_at),balance:Math.max(0,Number(invoice.amount||0)-(paymentByInvoice.get(invoice.id)||0)),client:currentUser?.user_metadata?.full_name||currentUser?.email||"Client",booking:String(invoice.booking_id||"").slice(0,8)}));
          const button=document.createElement("button");button.type="button";button.className="button light client-print-receipt";button.textContent="Download receipt "+p.receipt_number;button.dataset.receipt=payload;node.appendChild(button);
        });
      });
      if (target) target.querySelectorAll(".portal-item").forEach((node, index) => {
        const invoice = invoices[index];
        if (invoice) {
          const paid = paymentByInvoice.get(invoice.id) || 0;
          const amount = node.querySelector("span");
          if (amount) amount.textContent = money(invoice.amount) + " · Paid: " + money(paid);
        }
      });
    }
  }

  updateClientDocumentNotifications(quotations || [], invoices || [], clientBookings, user);

  const projectIds = clientProjects.map(item => item.id);
  await loadSection(
    "portal-deliverables",
    "deliverables",
    projectIds.length ? supabase.from("deliverables").select("*").in("project_id", projectIds).order("uploaded_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    item => '<div class="portal-item"><strong>' + escapeHtml(item.title || "Project file") + '</strong><small>' + escapeHtml(item.description || "") + '</small>' +
      (item.file_url && /^https?:\/\//i.test(item.file_url) ? '<a href="' + escapeHtml(item.file_url) + '" target="_blank" rel="noopener">Open deliverable ↗</a>' : "") +
      '<small>Uploaded: ' + dateText(item.uploaded_at) + '</small></div>'
  );

  await loadSection(
    "portal-notifications",
    "notifications",
    supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
    item => '<div class="portal-item"><strong>' + escapeHtml(item.title) + '</strong><small>' + escapeHtml(item.message) + '</small><small>' + dateText(item.created_at) + (item.is_read ? " · Read" : " · New") + '</small></div>'
  );

  await loadClientMessages(supabase, user);
  const projectSelect = document.querySelector("#revision-project");
  if (projectSelect) projectSelect.innerHTML = '<option value="">Choose a project</option>' + clientProjects.map(item => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.project_name || "Project") + '</option>').join("");
  const bookingSelect = document.querySelector("#review-booking");
  if (bookingSelect) bookingSelect.innerHTML = '<option value="">General review (optional booking)</option>' + clientBookings.map(item => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.service_description || "Booking") + '</option>').join("");
}

let latestBookingReference = "";
const bookingForm = document.querySelector("#booking-form");
bookingForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const result = document.querySelector("#form-result");
  const submit = bookingForm.querySelector('button[type="submit"]');
  const data = Object.fromEntries(new FormData(bookingForm).entries());
  submit.disabled = true;
  result.textContent = "Submitting your booking…";
  try {
    const supabase = await getSupabase();
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    if (!user) {
      result.textContent = "Please sign in or create a client account first. Your enquiry details are still in the form.";
      showAuth();
      return;
    }
    const [{ data: divisions, error: divisionError }, { data: services, error: serviceError }] = await Promise.all([
      supabase.from("divisions").select("id,name"),
      supabase.from("services").select("id,name").eq("is_active", true)
    ]);
    if (divisionError) throw divisionError;
    if (serviceError) throw serviceError;
    const division = (divisions || []).find(item => item.name.toLowerCase() === data.division.toLowerCase());
    const service = (services || []).find(item => item.name.toLowerCase() === data.service.toLowerCase());
    const { data: createdBooking, error } = await supabase.from("bookings").insert({
      client_id: user.id,
      division_id: division?.id || null,
      service_id: service?.id || null,
      service_description: data.service + " — " + data.details,
      status: "received"
    }).select("id").single();
    if (error) throw error;
    latestBookingReference = createdBooking?.id || "";

    // Social Media Management quotations and deposit invoices are created
    // securely by the Supabase booking trigger, not by the client browser.
    const socialPackage = data.service.match(/Social Media Management\\s*[—-]\\s*(Starter|Professional|Premium).*?KSh\\s*([\\d,]+)/i);
    if (socialPackage) {
      const packageName = socialPackage[1];
      const monthlyFee = Number(socialPackage[2].replace(/,/g, ""));
      const deposit = Math.round(monthlyFee * 0.5 * 100) / 100;
      result.textContent = "Booking received. Your " + packageName + " quotation (" + money(monthlyFee) + ") and 50% startup deposit invoice (" + money(deposit) + ") are being added to your client dashboard.";
    } else {
      result.textContent = "Your booking has been received. Divers will review your request and prepare the quotation and invoice.";
    }
    bookingForm.reset();
    await refreshAuthState(user);
    const paymentPanel = document.querySelector("#payment-options");
    const payToggle = document.querySelector("#pay-now-toggle");
    if (paymentPanel) paymentPanel.hidden = false;
    if (payToggle) {
      payToggle.setAttribute("aria-expanded", "true");
      const arrow = payToggle.querySelector(".pay-now-arrow");
      if (arrow) arrow.textContent = "−";
    }
    document.querySelector("#cart")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    result.textContent = "We could not submit your booking: " + (error.message || "Please try again.");
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#revision-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const feedback = document.querySelector("#revision-feedback");
  const data = Object.fromEntries(new FormData(form).entries());
  feedback.textContent = "Sending request…";
  try {
    const supabase = await getSupabase();
    const { error } = await supabase.from("revisions").insert({ project_id: data.project_id, client_id: currentUser.id, request: data.request, status: "pending" });
    if (error) throw error;
    feedback.textContent = "Revision request submitted.";
    form.reset();
  } catch (error) { feedback.textContent = "Could not submit: " + error.message; }
});

document.querySelector("#review-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const feedback = document.querySelector("#review-feedback");
  const data = Object.fromEntries(new FormData(form).entries());
  feedback.textContent = "Sending review…";
  try {
    const supabase = await getSupabase();
    const { error } = await supabase.from("reviews").insert({
      booking_id: data.booking_id || null,
      client_id: currentUser.id,
      rating: Number(data.rating),
      comment: data.comment || "",
      is_approved: false
    });
    if (error) throw error;
    feedback.textContent = "Thank you. Your review has been submitted for approval.";
    form.reset();
  } catch (error) { feedback.textContent = "Could not submit: " + error.message; }
});


// Show only reviews that have been approved for public display.
async function loadPublicReviews() {
  const target = document.querySelector("#testimonial-list");
  if (!target) return;
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from("reviews")
      .select("rating,comment,created_at")
      .eq("is_approved", true)
      .not("comment", "is", null)
      .order("created_at", { ascending: false })
      .limit(6);
    if (error) throw error;
    const reviews = (data || []).filter(item => String(item.comment || "").trim());
    if (!reviews.length) {
      target.innerHTML = '<p class="testimonial-empty">We are preparing this space for approved client feedback. Be among the first to share your experience after working with Divers.</p>';
      return;
    }
    target.innerHTML = reviews.map(item => {
      const rating = Math.max(1, Math.min(5, Number(item.rating) || 0));
      const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
      return '<article class="testimonial-card"><div class="testimonial-stars" aria-label="' + rating + ' out of 5 stars">' + stars + '</div><p class="testimonial-quote">“' + escapeHtml(item.comment) + '”</p><div class="testimonial-author"><strong>Verified client</strong><small>' + dateText(item.created_at) + '</small></div></article>';
    }).join("");
  } catch (error) {
    console.warn("Public reviews are unavailable:", error);
    target.innerHTML = '<p class="testimonial-empty">Client feedback will be displayed here when available.</p>';
  }
}
loadPublicReviews();

// Restore an existing login on page refresh and keep the navigation in sync.
(async function restoreSession() {
  try {
    const supabase = await getSupabase();
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) await refreshAuthState(session.user);
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        currentUser = null;
        currentRole = null;
        if (dashboard) dashboard.hidden = true;
        const adminDashboard = document.querySelector("#admin-dashboard");
        if (adminDashboard) adminDashboard.hidden = true;
        if (openAuth) openAuth.textContent = "Client login";
        if (navSignout) navSignout.hidden = true;
        if (logoutButton) logoutButton.hidden = true;
      }
    });
  } catch (error) {
    console.error("Session restore error:", error);
  }
})();


// Lightweight service cart. It stores selections in this browser only; no payment is collected here.
const CART_STORAGE_KEY = "divers_service_cart_v1";
let serviceCart = [];
try { serviceCart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]"); } catch { serviceCart = []; }
function cartMoney(value) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(value || 0);
}
function saveCart() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serviceCart));
  renderCart();
}

// Reveal the payment methods only when the customer taps Pay now.
document.querySelector("#pay-now-toggle")?.addEventListener("click", event => {
  const button = event.currentTarget;
  const panel = document.querySelector("#payment-options");
  const opening = panel?.hidden ?? true;
  if (panel) panel.hidden = !opening;
  button.setAttribute("aria-expanded", String(opening));
  const icon = button.querySelector(".pay-now-arrow");
  if (icon) icon.textContent = opening ? "−" : "＋";
});

// Show one payment detail panel at a time.
document.querySelector(".payment-choice-list")?.addEventListener("click", event => {
  const button = event.target.closest("[data-payment-choice]");
  if (!button) return;
  const choice = button.dataset.paymentChoice;
  const selectedPanel = document.querySelector('[data-payment-detail="' + choice + '"]');
  const shouldOpen = selectedPanel?.hidden ?? true;
  document.querySelectorAll("[data-payment-detail]").forEach(panel => { panel.hidden = true; });
  document.querySelectorAll("[data-payment-choice]").forEach(option => {
    option.setAttribute("aria-expanded", "false");
    const icon = option.querySelector(".choice-chevron");
    if (icon) icon.textContent = "＋";
  });
  if (selectedPanel && shouldOpen) {
    selectedPanel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    const icon = button.querySelector(".choice-chevron");
    if (icon) icon.textContent = "−";
  }
});

// Send payment proof to Divers for manual review via WhatsApp.
document.querySelector("#send-payment-proof")?.addEventListener("click", () => {
  const field = document.querySelector("#payment-reference");
  const feedback = document.querySelector("#payment-proof-feedback");
  const reference = field?.value.trim();
  if (!reference) {
    if (feedback) feedback.textContent = "Paste your transaction message or code first.";
    field?.focus();
    return;
  }
  const total = serviceCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const order = serviceCart.length ? serviceCart.map(item => item.quantity + " × " + item.name).join(", ") : "Please help identify my payment";
  const message = "Hello Divers Digital Solutions, I am submitting payment confirmation for manual verification.\\n\\nBooking reference: " + (latestBookingReference ? latestBookingReference.slice(0,8) : "Please identify my booking") + "\\nServices: " + order + "\\nEstimated cart total: " + cartMoney(total) + "\\n\\nTransaction message / code:\\n" + reference;
  const url = "https://wa.me/254717745166?text=" + encodeURIComponent(message);
  window.open(url, "_blank", "noopener,noreferrer");
  if (feedback) feedback.textContent = "WhatsApp opened with your confirmation message. Review it and press Send there.";
});
function renderCart() {
  const list = document.querySelector("#cart-items");
  const totalNode = document.querySelector("#cart-total");
  const countNode = document.querySelector("#cart-count");
  const checkout = document.querySelector("#cart-checkout");
  const clear = document.querySelector("#cart-clear");
  if (!list) return;
  const count = serviceCart.reduce((sum, item) => sum + item.quantity, 0);
  const total = serviceCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (countNode) countNode.textContent = String(count);
  if (totalNode) totalNode.textContent = cartMoney(total);
  if (checkout) checkout.disabled = !serviceCart.length;
  if (clear) clear.disabled = !serviceCart.length;
  list.innerHTML = serviceCart.length ? serviceCart.map((item, index) =>
    '<article class="cart-item"><div><strong>' + escapeHtml(item.name) + '</strong><small>' + (item.isStarting ? 'Starting price · ' : '') + cartMoney(item.price) + (item.monthly ? ' / month' : '') + '</small></div><div class="cart-item-controls"><button type="button" data-cart-minus="' + index + '" aria-label="Decrease quantity">−</button><span>' + item.quantity + '</span><button type="button" data-cart-plus="' + index + '" aria-label="Increase quantity">+</button><button type="button" data-cart-remove="' + index + '" aria-label="Remove item">Remove</button></div></article>'
  ).join("") : '<p class="portal-empty">Your cart is empty. Choose a service from the booking form to get started.</p>';
}
document.querySelector("#add-to-cart")?.addEventListener("click", () => {
  const select = bookingForm?.querySelector('[name="service"]');
  const feedback = document.querySelector("#cart-feedback");
  const name = select?.value || "";
  if (!name) { if (feedback) feedback.textContent = "Please choose a service first."; return; }
  const match = name.match(/KSh\s*([\d,]+)/i);
  if (!match) { if (feedback) feedback.textContent = "This service needs a custom quotation. Please submit it through the booking form."; return; }
  const price = Number(match[1].replace(/,/g, ""));
  const monthly = /month/i.test(name);
  const isStarting = /from/i.test(name);
  const existing = serviceCart.find(item => item.name === name);
  if (existing) existing.quantity += 1;
  else serviceCart.push({ name, price, quantity: 1, monthly, isStarting });
  saveCart();
  if (feedback) feedback.textContent = "Added to your cart.";
});
document.querySelector("#cart-items")?.addEventListener("click", event => {
  const plus = event.target.closest("[data-cart-plus]");
  const minus = event.target.closest("[data-cart-minus]");
  const remove = event.target.closest("[data-cart-remove]");
  if (plus) serviceCart[Number(plus.dataset.cartPlus)].quantity += 1;
  if (minus) {
    const item = serviceCart[Number(minus.dataset.cartMinus)];
    item.quantity -= 1;
    if (item.quantity <= 0) serviceCart.splice(Number(minus.dataset.cartMinus), 1);
  }
  if (remove) serviceCart.splice(Number(remove.dataset.cartRemove), 1);
  if (plus || minus || remove) saveCart();
});
document.querySelector("#cart-clear")?.addEventListener("click", () => { serviceCart = []; saveCart(); });
document.querySelector("#cart-checkout")?.addEventListener("click", () => {
  if (!serviceCart.length) return;
  const select = bookingForm?.querySelector('[name="service"]');
  const details = bookingForm?.querySelector('[name="details"]');
  if (select) {
    const first = [...select.options].find(option => option.value === serviceCart[0].name || option.textContent.trim() === serviceCart[0].name);
    if (first) select.value = first.value || first.textContent.trim();
  }
  if (details) {
    const orderLines = serviceCart.map(item => item.quantity + ' × ' + item.name + ' (' + cartMoney(item.price * item.quantity) + (item.monthly ? ' per month' : '') + ')').join('\n');
    details.value = 'Cart selection:\n' + orderLines + '\nEstimated cart total: ' + cartMoney(serviceCart.reduce((sum, item) => sum + item.price * item.quantity, 0)) + '\n\nPlease confirm scope, final quotation and next steps.';
  }
  document.querySelector("#booking")?.scrollIntoView({ behavior: "smooth" });
  document.querySelector("#form-result").textContent = "Your cart has been added to the booking form. Submit the booking request to receive confirmation and a final quote.";
});
renderCart();


// Progressive Web App: enable installation and offline access to the core site shell.
let deferredInstallPrompt = null;
const installAppButton = document.querySelector("#install-app");
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (installAppButton) installAppButton.hidden = false;
});
installAppButton?.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installAppButton.hidden = true;
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  if (installAppButton) installAppButton.hidden = true;
});
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(error => {
      console.error("App offline support could not be enabled:", error);
    });
  });
}


// Accessible horizontal sliders for the impact, Why Divers and Insights sections.
document.querySelectorAll("[data-slider]").forEach(slider => {
  const track = slider.querySelector("[data-slider-track]");
  const section = slider.closest("section");
  const previous = section?.querySelector("[data-slide-prev]");
  const next = section?.querySelector("[data-slide-next]");
  if (!track || !previous || !next) return;
  const updateButtons = () => {
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    previous.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= max - 2;
  };
  const move = direction => {
    const card = track.firstElementChild;
    const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 16;
    const distance = card ? card.getBoundingClientRect().width + gap : track.clientWidth * .85;
    track.scrollBy({ left: direction * distance, behavior: "smooth" });
  };
  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  track.addEventListener("scroll", updateButtons, { passive: true });
  window.addEventListener("resize", updateButtons);
  updateButtons();
});


/* Bottom navigation behaves as app screens rather than in-page footer links. */
(() => {
  const body = document.body;
  const navItems = [...document.querySelectorAll(".bottom-nav [data-page]")];
  const screens = {
    home: ["home"],
    categories: ["services", "divisions", "testimonials"],
    pricing: ["packages", "cart"],
    bookings: ["booking"],
    account: ["client-dashboard", "admin-dashboard"]
  };
  function showPage(page, options = {}) {
    if (!screens[page]) page = "home";
    body.classList.add("app-shell");
    body.dataset.appPage = page;
    navItems.forEach(item => {
      const active = item.dataset.page === page;
      item.classList.toggle("active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    if (options.scroll !== false) window.scrollTo({top: 0, behavior: "instant"});
  }
  navItems.forEach(item => item.addEventListener("click", () => {
    const page = item.dataset.page;
    if (page === "account" && !currentUser) {
      showAuth();
      return;
    }
    showPage(page);
  }));
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    const page = Object.keys(screens).find(key => screens[key].includes(id));
    if (!page) return;
    event.preventDefault();
    if (page === "account" && !currentUser) {
      showAuth();
      return;
    }
    showPage(page);
    if (id !== screens[page][0]) {
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({behavior:"smooth",block:"start"}));
    }
  });
  showPage("home", {scroll:false});
  window.diversShowPage = showPage;
})();
