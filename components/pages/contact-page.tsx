"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { getApiUrl } from "@/lib/api-url";
import { getApiErrorMessage, getUiErrorMessage } from "@/lib/ui-errors";
import { useToast } from "@/components/feedback/toast-provider";

type ContactResponse = {
  success: boolean;
  message?: string;
};

export default function ContactPage() {
  const { showToast } = useToast();
  const [sent, setSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSending(true);
    setError("");

    const formData = new FormData(event.currentTarget);
    const payload = {
      fullName: String(formData.get("fullName") ?? ""),
      email: String(formData.get("email") ?? ""),
      enquiryType: String(formData.get("enquiryType") ?? ""),
      subject: String(formData.get("subject") ?? ""),
      message: String(formData.get("message") ?? ""),
    };

    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/v1/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as ContactResponse;

      if (!response.ok || !result.success) {
        throw new Error(
          getApiErrorMessage(result, "Unable to send your enquiry."),
        );
      }

      setSent(true);
      showToast("Your enquiry has been sent.", "success");
    } catch (submitError) {
      console.error("Contact form submission failed:", submitError);
      const message = getUiErrorMessage(
        submitError,
        "Unable to send your enquiry. Please try again.",
      );
      setError(message);
      showToast(message, "error");
    } finally {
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
