"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  Inbox,
  LifeBuoy,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  TicketCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthProvider";
import {
  createSupportRequest,
  exchangeGuestSupportLink,
  getGuestSupportRequest,
  getSupportRequest,
  getSupportRequestByNumber,
  listSupportRequests,
  replyToGuestSupportRequest,
  replyToSupportRequest,
  requestGuestSupportAccess,
  revokeGuestSupportAccess,
} from "@/services/support";
import styles from "./support.module.css";

const TOPICS = [
  { value: "ACCOUNT_ACCESS", label: "Account access" },
  { value: "TECHNICAL_ISSUE", label: "Technical issue" },
  { value: "PRIVACY_DATA", label: "Privacy and data" },
  { value: "OTHER", label: "Something else" },
];

const STATUS_LABELS = {
  OPEN: "Unresponded",
  WAITING_FOR_USER: "Responded",
  WAITING_FOR_SUPPORT: "Unresponded",
  SOLVED: "Solved",
  CLOSED: "Closed",
};

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function makeInitialForm(profile) {
  return {
    name: profile?.displayName || profile?.name || "",
    email: profile?.email || "",
    category: "TECHNICAL_ISSUE",
    subject: "",
    message: "",
  };
}

function StatusBadge({ status }) {
  const safeStatus = STATUS_LABELS[status] ? status : "OPEN";
  return <span className={`${styles.statusBadge} ${styles[`status${safeStatus}`] || ""}`}>{STATUS_LABELS[safeStatus]}</span>;
}

export default function SupportCenter() {
  const { jwtToken, loading: authLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const routeQuery = searchParams.toString();
  const isAccessLinkPage = pathname === "/support/guest/access";
  const [form, setForm] = useState(() => makeInitialForm(null));
  const [accessForm, setAccessForm] = useState({ ticketNumber: "", email: "" });
  const [requests, setRequests] = useState([]);
  const [activeTicket, setActiveTicket] = useState(null);
  const [reply, setReply] = useState("");
  const [view, setView] = useState("new");
  const [showGuestAccess, setShowGuestAccess] = useState(false);
  const [guestTicketNumber, setGuestTicketNumber] = useState("");
  const [guestRequestNumber, setGuestRequestNumber] = useState("");
  const [linkStatus, setLinkStatus] = useState("idle");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState("");
  const requestSequence = useRef(0);
  const exchangeStarted = useRef(false);
  const isRegistered = Boolean(jwtToken) && !isAccessLinkPage;
  const canReply = activeTicket && !["CLOSED"].includes(activeTicket.status);

  const showError = useCallback((message) => {
    setError(message || "Something went wrong. Please try again.");
    setNotice(null);
  }, []);

  const loadRegisteredRequests = useCallback(async (selectFirst = false, targetTicketNumber = "") => {
    if (!jwtToken) return;
    try {
      const result = await listSupportRequests(jwtToken);
      const list = result.data || [];
      setRequests(list);
      if (targetTicketNumber) {
        const ticket = await getSupportRequestByNumber(jwtToken, targetTicketNumber);
        setView("thread");
        setActiveTicket(ticket.data);
      } else if (selectFirst && list.length > 0) {
        setView("thread");
        const ticket = await getSupportRequest(jwtToken, list[0].id);
        setActiveTicket(ticket.data);
      } else if (selectFirst) {
        setView("new");
        setActiveTicket(null);
      }
    } catch (requestError) {
      showError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [jwtToken, showError]);

  const loadGuestTicket = useCallback(async (ticketNumber) => {
    if (!ticketNumber) return;
    const sequence = ++requestSequence.current;
    setIsLoading(true);
    setError("");
    try {
      const result = await getGuestSupportRequest(ticketNumber);
      if (sequence !== requestSequence.current) return;
      setGuestTicketNumber(ticketNumber);
      setActiveTicket(result.data);
      setView("thread");
      setLinkStatus("ready");
    } catch (requestError) {
      if (sequence !== requestSequence.current) return;
      setActiveTicket(null);
      setGuestTicketNumber(ticketNumber);
      setAccessForm((current) => ({ ...current, ticketNumber }));
      setLinkStatus("expired");
      setShowGuestAccess(true);
      showError(requestError.message);
    } finally {
      if (sequence === requestSequence.current) setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    if (authLoading) return;
    const query = new URLSearchParams(routeQuery);
    const token = query.get("token");
    const ticketNumber = query.get("ticket") || query.get("guestTicket");

    if (isAccessLinkPage && token && !exchangeStarted.current) {
      exchangeStarted.current = true;
      // Remove the one-time token from the address bar before exchanging it.
      window.history.replaceState(null, "", `${window.location.pathname}${ticketNumber ? `?ticket=${encodeURIComponent(ticketNumber)}` : ""}`);
      setLinkStatus("exchanging");
      setIsLoading(true);
      exchangeGuestSupportLink(token)
        .then((result) => {
          const exchangedTicket = result.data?.ticketNumber || ticketNumber;
          if (!exchangedTicket) throw new Error("The support link did not include a request number.");
          if (result.data?.requiresLogin) {
            const returnTo = `/support?ticket=${encodeURIComponent(exchangedTicket)}`;
            router.replace(`/auth?redirect=${encodeURIComponent(returnTo)}`);
            return;
          }
          window.history.replaceState(null, "", `/support/guest/access?ticket=${encodeURIComponent(exchangedTicket)}`);
          setLinkStatus("ready");
          loadGuestTicket(exchangedTicket);
        })
        .catch((requestError) => {
          setLinkStatus("expired");
          setIsLoading(false);
          setAccessForm((current) => ({ ...current, ticketNumber: ticketNumber || current.ticketNumber }));
          setShowGuestAccess(true);
          showError(requestError.message);
        });
      return;
    }

    if (isAccessLinkPage && exchangeStarted.current && !token) return;

    if (isRegistered) {
      const timer = window.setTimeout(() => {
        if (!ticketNumber) {
          setView("new");
          setActiveTicket(null);
        }
        loadRegisteredRequests(Boolean(ticketNumber), ticketNumber || "");
      }, 0);
      return () => window.clearTimeout(timer);
    }

    if (!isAccessLinkPage && ticketNumber && /^SO-\d{8}-[A-F0-9]{16}$/i.test(ticketNumber)) {
      const returnTo = `/support?ticket=${encodeURIComponent(ticketNumber.toUpperCase())}`;
      router.replace(`/auth?redirect=${encodeURIComponent(returnTo)}`);
      return;
    }

    if (ticketNumber) {
      const timer = window.setTimeout(() => loadGuestTicket(ticketNumber), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setIsLoading(false), 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, isRegistered, isAccessLinkPage, loadRegisteredRequests, loadGuestTicket, router, routeQuery, showError]);

  useEffect(() => {
    const handleSupportRefresh = (event) => {
      const ticketNumber = event.detail?.ticket || "";
      if (isRegistered && ticketNumber) loadRegisteredRequests(false, ticketNumber);
      else if (guestTicketNumber) loadGuestTicket(guestTicketNumber);
    };
    window.addEventListener("support:refresh", handleSupportRefresh);
    return () => window.removeEventListener("support:refresh", handleSupportRefresh);
  }, [guestTicketNumber, isRegistered, loadGuestTicket, loadRegisteredRequests]);

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const refreshActiveTicket = useCallback(async () => {
    if (!activeTicket) return;
    try {
      const result = isRegistered
        ? await getSupportRequest(jwtToken, activeTicket.id)
        : await getGuestSupportRequest(guestTicketNumber);
      setActiveTicket(result.data);
    } catch (requestError) {
      showError(requestError.message);
    }
  }, [activeTicket, guestTicketNumber, isRegistered, jwtToken, showError]);

  useEffect(() => {
    if (!activeTicket || view !== "thread") return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshActiveTicket();
    }, 20000);
    return () => window.clearInterval(interval);
  }, [activeTicket?.id, view, refreshActiveTicket]);

  const handleCreateRequest = async (event) => {
    event.preventDefault();
    setError("");
    setNotice(null);
    setIsSubmitting(true);
    try {
      const requestBody = {
        ...form,
        ...(isRegistered ? {} : { email: form.email.trim(), name: form.name.trim() }),
      };
      const result = await createSupportRequest(isRegistered ? jwtToken : null, requestBody);
      if (isRegistered) {
        const ticket = await getSupportRequest(jwtToken, result.data.id);
        setActiveTicket(ticket.data);
        setRequests((current) => [result.data, ...current.filter((item) => item.id !== result.data.id)]);
        setView("thread");
        router.replace(`/support?ticket=${encodeURIComponent(ticket.data.ticketNumber)}`, { scroll: false });
        setNotice({ type: "success", text: "Your request is in the support queue. We’ll reply here and notify you by email." });
      } else {
        setGuestRequestNumber(result.data.ticketNumber);
        setShowGuestAccess(false);
        setForm((current) => ({ ...current, subject: "", message: "" }));
        setNotice(null);
      }
    } catch (requestError) {
      showError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReply = async (event) => {
    event.preventDefault();
    const message = reply.trim();
    if (!message || !activeTicket) return;
    setIsSubmitting(true);
    setError("");
    try {
      if (isRegistered) await replyToSupportRequest(jwtToken, activeTicket.id, message);
      else await replyToGuestSupportRequest(guestTicketNumber, message);
      setReply("");
      await refreshActiveTicket();
      setNotice({ type: "success", text: "Your reply was sent." });
      if (isRegistered) loadRegisteredRequests(false);
    } catch (requestError) {
      showError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuestAccessRequest = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setNotice(null);
    try {
      const result = await requestGuestSupportAccess(accessForm.ticketNumber.trim().toUpperCase(), accessForm.email.trim());
      setNotice({ type: "success", text: result.message || "If those details match a request, we’ll send a secure access link to the email address on it." });
    } catch (requestError) {
      showError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openGuestAccess = () => {
    setAccessForm((current) => ({
      ticketNumber: current.ticketNumber || guestRequestNumber,
      email: current.email || form.email,
    }));
    setShowGuestAccess(true);
    setGuestRequestNumber("");
    setError("");
    setNotice(null);
  };

  const returnToGuestRequestForm = () => {
    setShowGuestAccess(false);
    setError("");
    setNotice(null);
  };

  const handleGuestSignOut = async () => {
    try {
      await revokeGuestSupportAccess(guestTicketNumber);
    } catch {
      // The browser can still discard this local view if the session has already expired.
    }
    router.replace("/support");
    setActiveTicket(null);
    setGuestTicketNumber("");
    setView("new");
    setError("");
    setNotice({ type: "success", text: "You’ve left this support inbox on this device." });
  };

  const selectedTopic = useMemo(() => TOPICS.find((topic) => topic.value === activeTicket?.category)?.label || "Support", [activeTicket]);

  if (authLoading || (isLoading && !activeTicket && !guestRequestNumber && linkStatus !== "expired" && !(isAccessLinkPage && linkStatus === "exchanging"))) {
    return <main className={styles.page}><div className={styles.loading}><LoaderCircle size={22} className={styles.spin} /> Loading your support center…</div></main>;
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.hero}>
          <div className={styles.heroTopline}><span className={styles.heroIcon}><LifeBuoy size={20} /></span><span>Spoken Odyssey care</span></div>
          <div className={styles.heroMain}>
            <div>
              <p className={styles.eyebrow}>SUPPORT CENTER</p>
              <h1>We’re here to help.</h1>
              <p className={styles.heroCopy}>Tell us what’s going on. Your conversation stays in one secure place, and our team will follow up here.</p>
            </div>
            <div className={styles.heroTrust}><ShieldCheck size={18} /><span>Private and secure support</span></div>
          </div>
          {!isRegistered && <div className={styles.guestNote}><LockKeyhole size={15} /><span>No account needed. We’ll email you a secure link to verify and reply.</span></div>}
        </header>

        {notice && <div className={`${styles.notice} ${notice.type === "success" ? styles.noticeSuccess : ""}`} role="status"><CheckCircle2 size={18} /><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">×</button></div>}
        {error && <div className={styles.errorNotice} role="alert"><CircleHelp size={18} /><span>{error}</span><button type="button" onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}

        {isRegistered ? (
          <div className={styles.workspace}>
            <aside className={styles.sidebar}>
              <div className={styles.sidebarHeader}>
                <div><p className={styles.panelEyebrow}>YOUR ACCOUNT</p><h2>My requests</h2></div>
                <button type="button" className={styles.iconButton} onClick={() => loadRegisteredRequests(false)} aria-label="Refresh requests"><RefreshCw size={16} /></button>
              </div>
              <button type="button" className={`${styles.newRequestButton} ${view === "new" ? styles.newRequestActive : ""}`} onClick={() => { setView("new"); setActiveTicket(null); setError(""); setNotice(null); router.replace("/support", { scroll: false }); }}><Plus size={17} /> New request</button>
              {requests.length === 0 ? (
                <div className={styles.emptyList}><Inbox size={22} /><p>No requests yet</p><span>Start a conversation with our support team.</span></div>
              ) : (
                <div className={styles.ticketList}>
                  {requests.map((ticket) => (
                    <button key={ticket.id} type="button" className={`${styles.ticketRow} ${activeTicket?.id === ticket.id ? styles.ticketRowActive : ""}`} onClick={async () => {
                      setError(""); setNotice(null); setIsLoading(true);
                      try { const result = await getSupportRequest(jwtToken, ticket.id); setActiveTicket(result.data); setView("thread"); router.replace(`/support?ticket=${encodeURIComponent(ticket.ticketNumber)}`, { scroll: false }); }
                      catch (requestError) { showError(requestError.message); }
                      finally { setIsLoading(false); }
                    }}>
                      <span className={styles.ticketRowTop}><strong>{ticket.ticketNumber}</strong><ChevronRight size={15} /></span>
                      <span className={styles.ticketSubject}>{ticket.subject}</span>
                      <span className={styles.ticketRowBottom}><StatusBadge status={ticket.status} /><span>{formatDate(ticket.lastMessageAt || ticket.updatedAt)}</span></span>
                    </button>
                  ))}
                </div>
              )}
              <div className={styles.sidebarFoot}><LockKeyhole size={14} /><span>Only you and the support team can read your requests.</span></div>
            </aside>

            <section className={styles.mainPanel}>
              {view === "new" ? (
                <RequestForm form={form} updateForm={updateForm} onSubmit={handleCreateRequest} isSubmitting={isSubmitting} registered />
              ) : activeTicket ? (
                <Conversation ticket={activeTicket} topic={selectedTopic} reply={reply} setReply={setReply} onReply={handleReply} onRefresh={refreshActiveTicket} isSubmitting={isSubmitting} canReply={canReply} onBack={() => { setView("new"); setActiveTicket(null); router.replace("/support", { scroll: false }); }} showBack={false} />
              ) : <div className={styles.emptyMain}><MessageCircle size={30} /><h2>Select a request</h2><p>Choose a conversation or start a new support request.</p></div>}
            </section>
          </div>
        ) : (
          <div className={`${styles.guestLayout} ${styles.guestLayoutSingle}`}>
            <section className={styles.mainPanel} hidden={showGuestAccess && !activeTicket}>
              {isAccessLinkPage && linkStatus === "exchanging" ? (
                <div className={styles.linkState}><LoaderCircle size={26} className={styles.spin} /><h2>Verifying your secure link</h2><p>This link can only be used once. We’re opening your conversation…</p></div>
              ) : activeTicket && view === "thread" ? (
                <Conversation ticket={activeTicket} topic={selectedTopic} reply={reply} setReply={setReply} onReply={handleReply} onRefresh={refreshActiveTicket} isSubmitting={isSubmitting} canReply={canReply} onBack={handleGuestSignOut} showBack />
              ) : guestRequestNumber ? (
                <div className={styles.confirmation}>
                  <div className={styles.confirmationIcon}><Mail size={24} /></div>
                  <p className={styles.panelEyebrow}>REQUEST RECEIVED</p>
                  <h2>Check your inbox</h2>
                  <p>We’ll send a secure verification link to <strong>{form.email}</strong>. Open it to verify your email and continue this conversation. You don’t need to create an account.</p>
                  <div className={styles.reference}><span>Request reference</span><strong>{guestRequestNumber}</strong></div>
                  <p className={styles.smallNote}>Keep this reference in case you need a fresh access link later.</p>
                  <div className={styles.confirmationActions}>
                    <button className={styles.textButton} type="button" onClick={openGuestAccess}>Already have a request? Get a secure link <ArrowUpRight size={15} /></button>
                    <button className={styles.textButton} type="button" onClick={() => { setGuestRequestNumber(""); setNotice(null); setShowGuestAccess(false); }}>Send another request <Plus size={15} /></button>
                  </div>
                </div>
              ) : (
                <>
                  <RequestForm form={form} updateForm={updateForm} onSubmit={handleCreateRequest} isSubmitting={isSubmitting} />
                  <div className={styles.guestSecondaryAction}>
                    <span>Already sent a request?</span>
                    <button type="button" onClick={openGuestAccess}>Get a secure access link <ChevronRight size={15} /></button>
                    <span className={styles.guestSignIn}>Have an account? <Link href="/auth">Sign in</Link></span>
                  </div>
                </>
              )}
            </section>

            {!activeTicket && showGuestAccess && (
              <aside className={styles.guestAside}>
                <div className={styles.asideIcon}><TicketCheck size={21} /></div>
                <p className={styles.panelEyebrow}>{linkStatus === "expired" ? "LINK EXPIRED" : "GUEST ACCESS"}</p>
                <h2>{linkStatus === "expired" ? "Get a fresh access link" : "Return to your request"}</h2>
                <p>Enter the request reference and the same email address. We’ll email a secure link if they match.</p>
                <form className={styles.accessForm} onSubmit={handleGuestAccessRequest}>
                  <label>Request reference<input required autoComplete="off" placeholder="SO-20261130-…" value={accessForm.ticketNumber} onChange={(event) => setAccessForm((current) => ({ ...current, ticketNumber: event.target.value.toUpperCase() }))} /></label>
                  <label>Email address<input required type="email" autoComplete="email" placeholder="you@example.com" value={accessForm.email} onChange={(event) => setAccessForm((current) => ({ ...current, email: event.target.value }))} /></label>
                  <button className={styles.secondaryButton} type="submit" disabled={isSubmitting}>{isSubmitting ? <LoaderCircle size={17} className={styles.spin} /> : <Mail size={16} />} Email me a secure link</button>
                </form>
                <button className={styles.textButton} type="button" onClick={returnToGuestRequestForm}><ArrowLeft size={15} /> Back to send a request</button>
              </aside>
            )}
          </div>
        )}

        <div className={styles.footer}><span><Clock3 size={14} /> Replies are sent to your email and saved in this conversation.</span><Link href="/">Back to Spoken Odyssey <ArrowLeft size={14} /></Link></div>
      </div>
    </main>
  );
}

function RequestForm({ form, updateForm, onSubmit, isSubmitting, registered = false }) {
  return (
    <div className={styles.formPanel}>
      <div className={styles.panelHeading}>
        <div className={styles.panelHeadingIcon}><MessageCircle size={20} /></div>
        <div><p className={styles.panelEyebrow}>{registered ? "ACCOUNT SUPPORT" : "GUEST SUPPORT"}</p><h2>Start a conversation</h2><p>Give us a few details so we can get you to the right person.</p></div>
      </div>
      <form className={styles.requestForm} onSubmit={onSubmit}>
        {!registered && <div className={styles.formGrid}>
          <label>Your name <span className={styles.optional}>(optional)</span><input maxLength={100} autoComplete="name" placeholder="How should we address you?" value={form.name} onChange={(event) => updateForm("name", event.target.value)} /></label>
          <label>Email address<input required type="email" maxLength={254} autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(event) => updateForm("email", event.target.value)} /></label>
        </div>}
        <label>What do you need help with?<select value={form.category} onChange={(event) => updateForm("category", event.target.value)}>{TOPICS.map((topic) => <option key={topic.value} value={topic.value}>{topic.label}</option>)}</select></label>
        <label>Subject<input required minLength={5} maxLength={120} placeholder="A short summary of the issue" value={form.subject} onChange={(event) => updateForm("subject", event.target.value)} /></label>
        <label>How can we help?<textarea required minLength={10} maxLength={5000} rows={6} placeholder="Share the details that will help our team understand…" value={form.message} onChange={(event) => updateForm("message", event.target.value)} /><span className={styles.characterCount}>{form.message.length}/5,000</span></label>
        {!registered && <p className={styles.formPrivacy}><LockKeyhole size={14} /> We’ll only use your email to verify this request and respond to you.</p>}
        <div className={styles.formActions}><span>Text only · Please don’t include private family memories or media.</span><button className={styles.primaryButton} type="submit" disabled={isSubmitting}>{isSubmitting ? <LoaderCircle size={17} className={styles.spin} /> : <Send size={16} />}{isSubmitting ? "Sending…" : "Send request"}</button></div>
      </form>
    </div>
  );
}

function Conversation({ ticket, topic, reply, setReply, onReply, onRefresh, isSubmitting, canReply, onBack, showBack }) {
  return (
    <div className={styles.conversation}>
      <div className={styles.conversationHeader}>
        <div className={styles.conversationTitleRow}>
          {showBack && <button type="button" className={styles.backButton} onClick={onBack}><ArrowLeft size={16} /> Leave inbox</button>}
          <div className={styles.conversationTitle}><p className={styles.panelEyebrow}>{topic.toUpperCase()} · {ticket.ticketNumber}</p><h2>{ticket.subject}</h2><div className={styles.conversationMeta}><StatusBadge status={ticket.status} /><span>Opened {formatDate(ticket.createdAt)}</span></div></div>
          <button type="button" className={styles.iconButton} onClick={onRefresh} aria-label="Refresh conversation"><RefreshCw size={16} /></button>
        </div>
      </div>
      <div className={styles.messages} aria-live="polite">
        {(ticket.messages || []).map((message) => {
          const fromSupport = message.senderType === "ADMIN";
          return <article key={message.id} className={`${styles.message} ${fromSupport ? styles.supportMessage : styles.requesterMessage}`}>
            <div className={styles.messageTop}><strong>{fromSupport ? (message.senderName || "Spoken Odyssey Support") : "You"}</strong><time>{formatDate(message.createdAt)}</time></div>
            <p>{message.body}</p>
          </article>;
        })}
        {(!ticket.messages || ticket.messages.length === 0) && <div className={styles.emptyMessages}><MessageCircle size={22} /><p>Your support conversation will appear here.</p></div>}
      </div>
      <div className={styles.replyArea}>
        {canReply ? <form onSubmit={onReply}>
          <label htmlFor="support-reply">Your reply</label>
          <textarea id="support-reply" rows={3} maxLength={5000} placeholder="Write a reply…" value={reply} onChange={(event) => setReply(event.target.value)} required />
          <div className={styles.replyBottom}><span>{reply.length}/5,000 · Your reply is private to this conversation.</span><button type="submit" className={styles.primaryButton} disabled={isSubmitting || !reply.trim()}>{isSubmitting ? <LoaderCircle size={17} className={styles.spin} /> : <Send size={16} />}{isSubmitting ? "Sending…" : "Send reply"}</button></div>
        </form> : <div className={styles.closedNotice}><CheckCircle2 size={18} /><span>This request is closed. Please start a new request if you need more help.</span></div>}
      </div>
    </div>
  );
}
