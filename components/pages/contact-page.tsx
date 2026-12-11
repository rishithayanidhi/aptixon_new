"use client";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Mail, MapPin } from "lucide-react";
import { getApiUrl } from "@/lib/api-url";
import { postContactSubmission } from "@/lib/contact-submission";
import { useToast } from "@/components/feedback/toast-provider";

function createRequestKey() {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function ContactPage() {
  const { showToast } = useToast();
  const [sent, setSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const requestKeyRef = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );
  const sendingRef = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) {
      return;
    }

    sendingRef.current = true;
    setIsSending(true);
    setError("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = {
      fullName: String(formData.get("fullName") ?? ""),
      email: String(formData.get("email") ?? ""),
      enquiryType: String(formData.get("enquiryType") ?? ""),
      subject: String(formData.get("subject") ?? ""),
      message: String(formData.get("message") ?? ""),
    };
    const fingerprint = JSON.stringify(payload);
    let requestKey = "";
    let failureMessage =
      "Unable to submit your enquiry right now. Please try again shortly.";

    try {
      requestKey =
        requestKeyRef.current?.fingerprint === fingerprint
          ? requestKeyRef.current.key
          : createRequestKey();
      requestKeyRef.current = { fingerprint, key: requestKey };

      const apiUrl = getApiUrl();
      const result = await postContactSubmission(
        apiUrl,
        payload,
        requestKey,
      );

      if (!result.success) {
        failureMessage = result.message;
        throw new Error("Contact submission was not successful.");
      }

      requestKeyRef.current = null;
      form.reset();
      setSent(true);
      showToast("Your enquiry has been sent.", "success");
    } catch (submitError) {
      console.error("Contact form submission failed:", submitError);
      const message =
        submitError instanceof TypeError
          ? "Unable to connect to Aptixon services. Check your connection and try again."
          : failureMessage;
      setError(message);
      showToast(message, "error");
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }

  return (
    <main className="contact-page">
      <section className="page-hero contact-hero">
        <div className="container">
          <span className="eyebrow">CONTACT US</span>
          <h1>
            Let&apos;s make something <span>happen.</span>
          </h1>
          <p>
            Have a question, a project idea or a partnership opportunity?
            We&apos;d love to hear from you.
          </p>
        </div>
      </section>
      <section className="content-section contact-content">
        <div className="container contact-layout">
          <div>
            <span className="eyebrow">GET IN TOUCH</span>
            <h2>Start a conversation.</h2>
            <p className="lead">
              Connect with Aptixon and tell us how we can help.
            </p>
            <div className="contact-method">
              <Mail />
              <div>
                <b>Email</b>
                <span>administrator@aptixon.com</span>
              </div>
            </div>
            {/* <div className="contact-method">
              <Phone />
              <div>
                <b>Phone</b>
                <span>
                  Contact details can be configured by the site administrator.
                </span>
              </div>
            </div> */}
            <div className="contact-method">
              <MapPin />
              <div>
                <b>Location</b>
                <span>Banaswadi, Bengaluru, Karnataka, India</span>
              </div>
            </div>
            <div className="contact-map-frame">
              <iframe
                title="Map showing Banaswadi, Bengaluru, Karnataka"
                src="https://maps.google.com/maps?q=13.0103761%2C77.6481944&z=14&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
            {/* <a
              className="contact-map-link"
              href="https://maps.app.goo.gl/SUw2FTJeDYJtT1XN8"
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Maps
            </a> */}
          </div>
          <form
            className="form-card contact-form"
            onSubmit={handleSubmit}
            aria-busy={isSending}
          >
            <h2>Send an enquiry</h2>
            {sent ? (
              <div className="success">
                Thank you. Your enquiry has been sent to the appropriate team.
              </div>
            ) : (
              <>
                <label>
                  Name
                  <input
                    name="fullName"
                    required
                    maxLength={150}
                    placeholder="Your name"
                  />
                </label>
                <label>
                  Email
                  <input
                    name="email"
                    required
                    type="email"
                    maxLength={255}
                    placeholder="Email address"
                  />
                </label>
                <label>
                  Enquiry type
                  <select name="enquiryType" required defaultValue="general_enquiry">
                    <option value="general_enquiry">General enquiry</option>
                    <option value="technology_services">
                      Technology &amp; services
                    </option>
                    <option value="sports_games">
                      Sports &amp; games
                    </option>
                    <option value="eventra">Eventra</option>
                  </select>
                </label>
                <label>
                  Subject
                  <input
                    name="subject"
                    required
                    maxLength={180}
                    placeholder="Subject"
                  />
                </label>
                <label>
                  Message
                  <textarea
                    name="message"
                    required
                    maxLength={5000}
                    rows={5}
                    placeholder="How can we help?"
                  />
                </label>
                {error && (
                  <p className="formMessage" role="alert">
                    {error}
                  </p>
                )}
                <button
                  className="btn btn-green"
                  type="submit"
                  disabled={isSending}
                >
                  {isSending ? "Sending..." : "Send message"}
                </button>
              </>
            )}
          </form>
        </div>
      </section>
    </main>
  );
}
