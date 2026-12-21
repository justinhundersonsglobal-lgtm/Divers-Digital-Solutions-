const SUPABASE_URL = "https://zvemxzmyskrnwwaxflbe.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_T4g6mbnopJHYWbjRQ75e8g_DWNw66JH";
let supabasePromise;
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
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  }));
}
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
let authMode = "login";

function showAuth() {
  modal?.classList.add("open");
  modal?.setAttribute("aria-hidden", "false");
  authMessage.textContent = "";
}
function hideAuth() {
  modal?.classList.remove("open");
  modal?.setAttribute("aria-hidden", "true");
}
openAuth?.addEventListener("click", showAuth);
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
        options: { data: { full_name: data.full_name.trim(), phone: data.phone.trim() } }
      });
      if (error) throw error;
      authMessage.textContent = result.session
        ? "Your account has been created and you are signed in."
        : "Account created. Check your email for the confirmation link, then return here to sign in.";
      if (result.session) await refreshAuthState(result.session.user);
    } else {
      const { data: result, error } = await supabase.auth.signInWithPassword({
        email: data.email.trim(), password: data.password
      });
      if (error) throw error;
      authMessage.textContent = "Signed in successfully.";
      await refreshAuthState(result.user);
    }
  } catch (error) {
    authMessage.textContent = error.message || "Something went wrong. Please try again.";
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = authMode === "signup" ? "Create account" : "Sign in";
  }
});

async function refreshAuthState(user) {
  if (!user) return;
  const supabase = await getSupabase();
  openAuth.textContent = "My account";
  logoutButton.hidden = false;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role === "admin") {
    authMessage.textContent += "\\nAdmin account recognised. Your admin workspace will be connected in the next setup step.";
  }
}
logoutButton?.addEventListener("click", async () => {
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) { authMessage.textContent = error.message; return; }
  openAuth.textContent = "Client login";
  logoutButton.hidden = true;
  authMessage.textContent = "You have signed out.";
});
getSupabase().then(supabase => supabase.auth.getSession()).then(({ data }) => {
  if (data.session?.user) refreshAuthState(data.session.user);
}).catch(error => {
  console.error("Client login service could not load:", error);
});

const bookingForm = document.querySelector("#booking-form");
bookingForm?.addEventListener("submit", event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(bookingForm).entries());
  const message = [
    "DIVERS DIGITAL SOLUTIONS — PROJECT ENQUIRY",
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone || "Not provided"}`,
    `Division: ${data.division}`,
    `Service: ${data.service}`,
    `Project: ${data.details}`
  ].join("\\n");
  const result = document.querySelector("#form-result");
  result.textContent = "Your enquiry is ready. We are connecting online booking storage in the next setup step.";
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(message).then(() => {
      result.textContent = "Enquiry summary copied. Online booking submission will be enabled after the booking table fields are verified.";
    }).catch(() => { result.textContent = "Please copy the enquiry details and send them to us on WhatsApp or email."; });
  }
});
