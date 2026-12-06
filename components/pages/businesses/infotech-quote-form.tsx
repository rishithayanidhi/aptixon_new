"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { getApiUrl } from "@/lib/api-url";
import { infotechQuoteOptions } from "@/lib/infotech-quote-options";
import { INFOTECH_ROUTE } from "@/lib/auth";
import { getApiErrorMessage, getUiErrorMessage } from "@/lib/ui-errors";
import { useToast } from "@/components/feedback/toast-provider";

type Values = {
  fullName: string;
  company: string;
  email: string;
  phone: string;
  websiteType: string;
  pageCount: string;
  features: string[];
  budget: string;
  timeline: string;
  domain: string;
  hosting: string;
  content: string;
  design: string;
  additional: string;
};

type SelectField = Exclude<keyof Values, "features">;
type Props = {
  onSubmit?: (values: Values) => Promise<void> | void;
};

type QuoteSubmitResponse = {
  success: boolean;
  message?: string;
  data?: {
    referenceNumber?: string;
  };
};

const initialValues: Values = {
  fullName: "",
  company: "",
  email: "",
  phone: "",
  websiteType: "",
  pageCount: "",
  features: [],
  budget: "",
  timeline: "",
  domain: "",
  hosting: "",
  content: "",
  design: "",
  additional: "",
};

export default function QuoteRequestForm({ onSubmit }: Props) {
  const { showToast } = useToast();
  const [values, setValues] = useState(initialValues);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null);

  function setField<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggleFeature(feature: string) {
    setValues((current) => ({
      ...current,
      features: current.features.includes(feature)
        ? current.features.filter((item) => item !== feature)
        : [...current.features, feature],
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (values.features.length === 0) {
      const validationMessage =
        "Please select at least one feature or functionality.";
      setMessage(validationMessage);
      showToast(validationMessage, "error");
      return;
    }

    try {
      setBusy(true);

      const apiUrl = getApiUrl();

      const response = await fetch(`${apiUrl}/api/v1/quotes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      const result = (await response.json()) as QuoteSubmitResponse;

      if (!response.ok || !result.success) {
        throw new Error(
          getApiErrorMessage(result, "Unable to submit your requirements."),
        );
      }

      if (!result.data?.referenceNumber) {
        throw new Error(
          "Your requirements were submitted, but we couldn't retrieve the reference number. Please contact Aptixon Infotech.",
        );
      }

      setValues(initialValues);
      setReferenceNumber(result.data.referenceNumber);
    } catch (error) {
      const message = getUiErrorMessage(
        error,
        "Submission failed. Please try again.",
      );
      setMessage(message);
      showToast(message, "error");
    } finally {
      setBusy(false);
    }
  }

  function renderSelect(
    id: string,
    label: string,
    options: readonly string[],
    key: SelectField,
  ) {
    return (
      <div className="wq-field">
        <label htmlFor={id}>
          {label} <b>*</b>
        </label>
        <select
          id={id}
          required
          value={values[key]}
          onChange={(event) => setField(key, event.target.value)}
        >
          <option value="">Select an option</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <section className="aptixon-website-quote">
      <style>{`
        .aptixon-website-quote {
          --navy: #102a56;
          box-sizing: border-box;
          min-height: 100vh;
          padding: 48px 16px;
          color: #27364f;
          background: linear-gradient(135deg, #eef5ff 0%, #f7faff 52%, #eaf8f4 100%);
          font-family: Inter, "Segoe UI", Arial, sans-serif;
        }
        .wq-kicker {
          color: #14856b;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
        }
        .wq-card {
          max-width: 760px;
          margin: 0 auto;
          padding: 34px;
          background: #fff;
          border: 1px solid #dce6f2;
          border-radius: 24px;
          box-shadow: 0 22px 60px #102a5618;
        }
        .wq-head {
          margin-bottom: 24px;
          padding: 20px 22px;
          background: linear-gradient(115deg, #f0f7ff, #effaf6);
          border: 1px solid #dce9f4;
          border-left: 4px solid #1b9a7a;
          border-radius: 15px;
        }
        .wq-head h2 {
          margin: 8px 0;
          color: var(--navy);
          font-size: clamp(20px, 3vw, 25px);
          letter-spacing: -0.4px;
          line-height: 1.3;
        }
        .wq-head p,
        .wq-section > p {
          margin: 0;
          color: #64748b;
          font-size: 13px;
          line-height: 1.65;
        }
        .wq-section {
          margin-top: 25px;
          padding-top: 23px;
          border-top: 1px solid #e5ebf3;
        }
        .wq-section h3 {
          margin: 0 0 5px;
          color: var(--navy);
          font-size: 16px;
          letter-spacing: -0.15px;
        }
        .wq-section > p {
          margin-bottom: 16px;
        }
        .wq-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        .wq-field {
          display: flex;
          min-width: 0;
          flex-direction: column;
          gap: 8px;
        }
        .wq-field label,
        .wq-label {
          color: #354762;
          font-size: 12px;
          font-weight: 700;
        }
        .wq-field label b {
          color: #dc4d59;
        }
        .wq-field input,
        .wq-field select,
        .wq-field textarea {
          box-sizing: border-box;
          width: 100%;
          padding: 13px 14px;
          color: #1b2f4d;
          background: #fff;
          border: 1px solid #d3deeb;
          border-radius: 11px;
          font: inherit;
          font-size: 13px;
          outline: none;
          transition: border-color 0.18s, box-shadow 0.18s;
        }
        .wq-field input::placeholder,
        .wq-field textarea::placeholder {
          color: #98a5b7;
        }
        .wq-field input:focus,
        .wq-field select:focus,
        .wq-field textarea:focus {
          border-color: #238cba;
          box-shadow: 0 0 0 3px #238cba20;
        }
        .wq-field textarea {
          min-height: 110px;
          resize: vertical;
        }
        .wq-full {
          grid-column: 1 / -1;
        }
        .wq-checks {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px 13px;
          margin-top: 12px;
        }
        .wq-check-option {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          color: #40516b;
          font-size: 12px;
          line-height: 1.5;
          cursor: pointer;
        }
        .wq-check-option input {
          width: 16px;
          height: 16px;
          flex: none;
          margin: 1px 0 0;
          accent-color: #168b70;
        }
        .wq-message {
          margin: 18px 0;
          padding: 13px 15px;
          color: #9f2d35;
          background: #fff2f2;
          border: 1px solid #f2c9cc;
          border-radius: 11px;
          font-size: 13px;
        }
        .wq-success-card {
          max-width: 760px;
          margin: 0 auto;
          padding: 40px;
          background: #fff;
          border: 1px solid #dce6f2;
          border-radius: 24px;
          box-shadow: 0 22px 60px #102a5618;
          text-align: center;
        }
        .wq-success-icon {
          display: grid;
          width: 58px;
          height: 58px;
          margin: 0 auto 18px;
          place-items: center;
          color: #168b70;
          background: #effaf4;
          border-radius: 50%;
        }
        .wq-success-card h2 {
          margin: 8px 0;
          color: var(--navy);
          font-size: clamp(22px, 4vw, 30px);
        }
        .wq-success-copy {
          max-width: 540px;
          margin: 0 auto;
          color: #64748b;
          font-size: 14px;
          line-height: 1.7;
        }
        .wq-reference {
          margin: 26px auto;
          padding: 16px;
          color: #354762;
          background: #f4f8fc;
          border: 1px dashed #b8cadd;
          border-radius: 13px;
        }
        .wq-reference span {
          display: block;
          margin-bottom: 5px;
          color: #64748b;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 1px;
          text-transform: uppercase;
        }
        .wq-reference strong {
          color: var(--navy);
          font-size: 20px;
          letter-spacing: 0.6px;
          overflow-wrap: anywhere;
        }
        .wq-next-steps {
          max-width: 520px;
          margin: 0 auto;
          color: #40516b;
          text-align: left;
        }
        .wq-next-steps h3 {
          margin: 0 0 10px;
          color: var(--navy);
          font-size: 15px;
        }
        .wq-next-steps ul {
          display: grid;
          gap: 9px;
          margin: 0;
          padding-left: 20px;
          font-size: 13px;
          line-height: 1.6;
        }
        .wq-success-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 12px;
          margin-top: 28px;
        }
        .wq-success-actions button,
        .wq-success-actions a {
          display: inline-flex;
          min-height: 44px;
          align-items: center;
          justify-content: center;
          padding: 0 18px;
          border-radius: 11px;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
          cursor: pointer;
        }
        .wq-success-actions button {
          color: #fff;
          background: linear-gradient(100deg, #126c9a, #168b70);
          border: 0;
        }
        .wq-success-actions a {
          color: var(--navy);
          background: #fff;
          border: 1px solid #d3deeb;
        }
        .wq-submit {
          margin-top: 20px;
          padding: 14px 23px;
          color: #fff;
          background: linear-gradient(100deg, #126c9a, #168b70);
          border: 0;
          border-radius: 12px;
          box-shadow: 0 8px 18px #126c9a2c;
          font-size: 14px;
          font-weight: 750;
          cursor: pointer;
          transition: transform 0.18s, box-shadow 0.18s;
        }
        .wq-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 11px 22px #126c9a3b;
        }
        .wq-submit:disabled {
          opacity: 0.6;
          cursor: wait;
        }
        @media (max-width: 760px) {
          .aptixon-website-quote {
            padding: 28px 16px;
          }
          .wq-card {
            padding: 21px 16px;
          }
          .wq-grid {
            grid-template-columns: 1fr;
          }
          .wq-full {
            grid-column: auto;
          }
        }
        @media (max-width: 420px) {
          .wq-checks {
            grid-template-columns: 1fr;
          }
          .wq-head h2 {
            font-size: 19px;
          }
        }
      `}</style>

      {referenceNumber ? (
        <section
          className="wq-success-card"
          role="status"
          aria-live="polite"
          aria-labelledby="wq-success-title"
        >
          <div className="wq-success-icon" aria-hidden="true">
            <CheckCircle2 size={32} />
          </div>
          <span className="wq-kicker">Aptixon Infotech</span>
          <h2 id="wq-success-title">
            Thank you for registering your requirements!
          </h2>
          <p className="wq-success-copy">
            Your website project request has been received. Our team will review
            the details and contact you using the information you provided.
          </p>
          <div className="wq-reference">
            <span>Your reference number</span>
            <strong>{referenceNumber}</strong>
          </div>
          <div className="wq-next-steps">
            <h3>What happens next?</h3>
            <ul>
              <li>Our team will review your project requirements.</li>
              <li>We may contact you by email or phone to clarify details.</li>
              <li>Keep your reference number for any follow-up.</li>
            </ul>
          </div>
          <div className="wq-success-actions">
            <button
              type="button"
              onClick={() => {
                setReferenceNumber(null);
                setMessage("");
              }}
            >
              Submit another requirement
            </button>
            <Link href={INFOTECH_ROUTE}>Back to Infotech</Link>
          </div>
        </section>
      ) : (
      <form className="wq-card" onSubmit={handleSubmit}>
        <header className="wq-head">
          <span className="wq-kicker">Aptixon Infotech</span>
          <h2>Website Development Customer Requirement Form</h2>
          <p>
            Please share your requirements to help us prepare an accurate
            project estimation. Fields marked * are required.
          </p>
        </header>

        <section className="wq-section">
          <h3>Customer Information</h3>
          <p>Your contact details</p>
          <div className="wq-grid">
            <div className="wq-field">
              <label htmlFor="wq-name">
                Full Name <b>*</b>
              </label>
              <input
                id="wq-name"
                required
                autoComplete="name"
                placeholder="Your full name"
                value={values.fullName}
                onChange={(event) => setField("fullName", event.target.value)}
              />
            </div>
            <div className="wq-field">
              <label htmlFor="wq-company">Company / Business Name</label>
              <input
                id="wq-company"
                autoComplete="organization"
                placeholder="Your company or business"
                value={values.company}
                onChange={(event) => setField("company", event.target.value)}
              />
            </div>
            <div className="wq-field">
              <label htmlFor="wq-email">
                Email Address <b>*</b>
              </label>
              <input
                id="wq-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={values.email}
                onChange={(event) => setField("email", event.target.value)}
              />
            </div>
            <div className="wq-field">
              <label htmlFor="wq-phone">
                Contact Number <b>*</b>
              </label>
              <input
                id="wq-phone"
                type="tel"
                required
                autoComplete="tel"
                placeholder="Your contact number"
                value={values.phone}
                onChange={(event) => setField("phone", event.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="wq-section">
          <h3>Website Requirements</h3>
          <p>Tell us what you would like to build</p>
          <div className="wq-grid">
            <div className="wq-full">
              {renderSelect(
                "wq-type",
                "1. What type of website do you need?",
                infotechQuoteOptions.websiteTypes,
                "websiteType",
              )}
            </div>
            <div className="wq-full">
              {renderSelect(
                "wq-pages",
                "2. How many pages do you require?",
                infotechQuoteOptions.pageCounts,
                "pageCount",
              )}
            </div>
            <div className="wq-field wq-full">
              <span className="wq-label">
                3. What features and functionalities do you require? (Select all
                applicable features) <b>*</b>
              </span>
              <div className="wq-checks">
                {infotechQuoteOptions.features.map((feature) => (
                  <label className="wq-check-option" key={feature}>
                    <input
                      type="checkbox"
                      checked={values.features.includes(feature)}
                      onChange={() => toggleFeature(feature)}
                    />
                    <span>{feature}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="wq-full">
              {renderSelect(
                "wq-budget",
                "4. What is your estimated budget?",
                infotechQuoteOptions.budgets,
                "budget",
              )}
            </div>
            <div className="wq-full">
              {renderSelect(
                "wq-timeline",
                "5. What is your expected delivery timeline?",
                infotechQuoteOptions.timelines,
                "timeline",
              )}
            </div>
            {renderSelect(
              "wq-domain",
              "6. Do you already have a domain name?",
              infotechQuoteOptions.domainOptions,
              "domain",
            )}
            {renderSelect(
              "wq-hosting",
              "7. Do you have website hosting?",
              infotechQuoteOptions.hostingOptions,
              "hosting",
            )}
            {renderSelect(
              "wq-content",
              "8. Is your website content ready?",
              infotechQuoteOptions.contentOptions,
              "content",
            )}
            {renderSelect(
              "wq-design",
              "9. Do you have a preferred design or reference website?",
              infotechQuoteOptions.designOptions,
              "design",
            )}
          </div>
        </section>

        <section className="wq-section">
          <h3>Additional Requirements</h3>
          <p>
            Optional — share any other details that may help us understand your
            project
          </p>
          <div className="wq-field">
            <label htmlFor="wq-additional">
              Any other requirements or specifications?
            </label>
            <textarea
              id="wq-additional"
              placeholder="Describe any additional features, ideas or reference websites..."
              value={values.additional}
              onChange={(event) => setField("additional", event.target.value)}
            />
          </div>
        </section>

        {message && (
          <div className="wq-message" role="alert">
            {message}
          </div>
        )}
        <button className="wq-submit" type="submit" disabled={busy}>
          {busy ? "Submitting..." : "Submit requirements →"}
        </button>
      </form>
      )}
    </section>
  );
}
