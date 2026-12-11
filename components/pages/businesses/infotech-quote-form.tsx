"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CheckCircle2,
  Code2,
  Layers3,
  UserRound,
} from "lucide-react";
import { getApiUrl } from "@/lib/api-url";
import { infotechQuoteOptions } from "@/lib/infotech-quote-options";
import { INFOTECH_ROUTE } from "@/lib/auth";
import { getApiErrorMessage, getUiErrorMessage } from "@/lib/ui-errors";
import { useToast } from "@/components/feedback/toast-provider";
import {
  getLocalTodayIsoDate,
  validateInfotechAge,
  validateInfotechEmail,
  validateInfotechEventDate,
  validateInfotechMobile,
} from "@/lib/infotech-quote-validation";

type Values = {
  fullName: string;
  company: string;
  email: string;
  age: string;
  phone: string;
  eventDate: string;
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
  age: "",
  phone: "",
  eventDate: "",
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
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"email" | "age" | "phone" | "eventDate", string>>
  >({});

  function setField<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }));

    if (
      key === "email" ||
      key === "age" ||
      key === "phone" ||
      key === "eventDate"
    ) {
      const validatedKey: "email" | "age" | "phone" | "eventDate" = key;
      const error =
        validatedKey === "email"
          ? validateInfotechEmail(value as string)
          : validatedKey === "age"
            ? validateInfotechAge(value as string)
            : validatedKey === "phone"
              ? validateInfotechMobile(value as string)
              : validateInfotechEventDate(value as string);

      setFieldErrors((current) => {
        const next = { ...current };
        if (error) {
          next[validatedKey] = error;
        } else {
          delete next[validatedKey];
        }
        return next;
      });
    }
  }

  function validateField(
    key: "email" | "age" | "phone" | "eventDate",
  ) {
    const error =
      key === "email"
        ? validateInfotechEmail(values[key])
        : key === "age"
          ? validateInfotechAge(values[key])
          : key === "phone"
            ? validateInfotechMobile(values[key])
            : validateInfotechEventDate(values[key]);

    setFieldErrors((current) => {
      const next = { ...current };
      if (error) {
        next[key] = error;
      } else {
        delete next[key];
      }
      return next;
    });

    return error;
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

    const emailError = validateField("email");
    const ageError = validateField("age");
    const phoneError = validateField("phone");
    const eventDateError = validateField("eventDate");

    if (emailError || ageError || phoneError || eventDateError) {
      return;
    }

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
          --navy: #0b2455;
          box-sizing: border-box;
          min-height: 100vh;
          padding: 0 16px 48px;
          color: #0b2455;
          background: #f5f8fc;
          font-family: "DM Sans", Arial, sans-serif;
        }
        .wq-hero {
          position: relative;
          overflow: hidden;
          margin: 0 -16px;
          padding: 12px 16px 14px;
          color: #fff;
          background:
            radial-gradient(
              circle at 78% 50%,
              rgba(36, 89, 166, 0.6),
              transparent 32%
            ),
            linear-gradient(115deg, #0b2455, #2459a6);
        }
        .wq-hero-inner {
          position: relative;
          display: flex;
          max-width: 1120px;
          min-height: 142px;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          margin: 0 auto;
        }
        .wq-hero-copy {
          max-width: 660px;
        }
        .wq-kicker {
          color: #2fc34a;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
        }
        .wq-hero h1 {
          margin: 5px 0 6px;
          color: #fff;
          font-family: "Manrope", "DM Sans", Arial, sans-serif;
          font-size: clamp(27px, 3vw, 36px);
          font-weight: 800;
          letter-spacing: -0.7px;
          line-height: 1.16;
        }
        .wq-hero h1 span {
          color: #2fc34a;
        }
        .wq-hero p {
          margin: 0;
          color: #e0e9f8;
          font-size: 14px;
          line-height: 1.55;
        }
        .wq-hero-art {
          position: relative;
          display: block;
          width: 340px;
          height: 166px;
          flex: none;
        }
        .wq-hero-image {
          object-fit: contain;
          mix-blend-mode: lighten;
          opacity: 0.9;
        }
        .wq-card {
          position: relative;
          z-index: 2;
          max-width: 1120px;
          margin: 18px auto 0;
          padding: 22px 26px 28px;
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 22px;
          box-shadow: 0 16px 40px rgba(11, 36, 85, 0.1);
        }
        .wq-section > p {
          margin: 0;
          color: #64748b;
          font-size: 13px;
          line-height: 1.65;
        }
        .wq-section {
          margin-top: 22px;
        }
        .wq-section-heading {
          display: flex;
          min-height: 46px;
          align-items: center;
          gap: 14px;
          margin-bottom: 16px;
          padding: 6px 14px;
          background: linear-gradient(
            90deg,
            rgba(36, 89, 166, 0.1),
            rgba(47, 195, 74, 0.08)
          );
          border-radius: 10px;
        }
        .wq-section-icon {
          display: grid;
          width: 38px;
          height: 34px;
          flex: none;
          place-items: center;
          color: #2459a6;
          background: #e8f0fc;
          border-radius: 8px;
        }
        .wq-section-icon svg {
          width: 21px;
          height: 21px;
          stroke-width: 2.2;
        }
        .wq-section-heading h2 {
          margin: 0;
          color: var(--navy);
          font-family: "Manrope", "DM Sans", Arial, sans-serif;
          font-size: 17px;
          font-weight: 800;
          letter-spacing: -0.15px;
        }
        .wq-section > p {
          margin: -5px 0 14px;
          font-size: 13px;
        }
        .wq-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px 30px;
        }
        .wq-field {
          display: flex;
          min-width: 0;
          flex-direction: column;
          gap: 8px;
        }
        .wq-field label,
        .wq-label {
          color: #0b2455;
          font-size: 14px;
          font-weight: 700;
        }
        .wq-field label b {
          color: #dc4d59;
        }
        .wq-label b {
          color: #dc4d59;
        }
        .wq-field input,
        .wq-field select,
        .wq-field textarea {
          box-sizing: border-box;
          width: 100%;
          min-height: 44px;
          padding: 9px 12px;
          color: #0b2455;
          background: #fff;
          border: 1px solid #d6dee9;
          border-radius: 10px;
          font: inherit;
          font-size: 15px;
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
          border-color: #2fc34a;
          box-shadow: 0 0 0 3px rgba(47, 195, 74, 0.2);
        }
        .wq-field textarea {
          min-height: 110px;
          resize: vertical;
        }
        .wq-field-error {
          color: #b4232a;
          font-size: 13px;
          line-height: 1.35;
        }
        .wq-field input[aria-invalid="true"],
        .wq-field select[aria-invalid="true"] {
          border-color: #d66a70;
          box-shadow: 0 0 0 3px #d66a7018;
        }
        .wq-full {
          grid-column: 1 / -1;
        }
        .wq-checks {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 9px 12px;
          margin-top: 10px;
        }
        .wq-check-option {
          display: flex;
          min-height: 42px;
          align-items: center;
          gap: 11px;
          padding: 8px 10px;
          color: #40516b;
          background: #fff;
          border: 1px solid #e1e7ef;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 500;
          line-height: 1.4;
          cursor: pointer;
          transition: background-color 0.18s, border-color 0.18s;
        }
        .wq-check-option:hover {
          background: #f5f8fc;
          border-color: #a9c1e3;
        }
        .wq-check-option input {
          width: 16px;
          min-width: 16px;
          height: 16px;
          min-height: 16px;
          flex: none;
          margin: 0;
          padding: 0;
          accent-color: #2fc34a;
          cursor: pointer;
        }
        .wq-field .wq-check-option {
          font-weight: 500;
        }
        .wq-check-option:focus-within {
          outline: 3px solid rgba(47, 195, 74, 0.35);
          outline-offset: 1px;
        }
        .wq-message {
          margin: 18px 0;
          padding: 14px 16px;
          color: #9f2d35;
          background: #fff2f2;
          border: 1px solid #f2c9cc;
          border-radius: 11px;
          font-size: 14px;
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
          color: #0b2455;
          background: #2fc34a;
          border: 0;
          box-shadow: 0 8px 22px rgba(47, 195, 74, 0.25);
          transition: transform 0.18s, box-shadow 0.18s, background-color 0.18s;
        }
        .wq-success-actions a {
          color: var(--navy);
          background: #fff;
          border: 1px solid #d3deeb;
        }
        .wq-submit {
          margin-top: 20px;
          padding: 14px 23px;
          color: #0b2455;
          background: #2fc34a;
          border: 0;
          border-radius: 12px;
          box-shadow: 0 8px 22px rgba(47, 195, 74, 0.25);
          font-size: 15px;
          font-weight: 750;
          cursor: pointer;
          transition: transform 0.18s, box-shadow 0.18s;
        }
        .wq-submit:hover:not(:disabled),
        .wq-success-actions button:hover {
          transform: translateY(-1px);
          background: #28b642;
          box-shadow: 0 11px 24px rgba(47, 195, 74, 0.34);
        }
        .wq-submit:focus-visible,
        .wq-success-actions button:focus-visible,
        .wq-success-actions a:focus-visible {
          outline: 3px solid rgba(47, 195, 74, 0.5);
          outline-offset: 3px;
        }
        .wq-submit:disabled {
          opacity: 0.6;
          cursor: wait;
        }
        @media (max-width: 760px) {
          .aptixon-website-quote {
            padding: 0 12px 32px;
          }
          .wq-hero {
            margin: 0 -12px;
            padding: 18px;
          }
          .wq-hero-inner {
            min-height: 96px;
          }
          .wq-card {
            padding: 18px 16px 22px;
          }
          .wq-hero-art {
            width: 190px;
            transform: scale(0.82);
            transform-origin: right center;
          }
        }
        @media (max-width: 560px) {
          .wq-grid {
            grid-template-columns: 1fr;
          }
          .wq-full {
            grid-column: auto;
          }
          .wq-hero-art {
            display: none;
          }
          .wq-hero h1 {
            font-size: 24px;
          }
          .wq-checks {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <header className="wq-hero">
        <div className="wq-hero-inner">
          <div className="wq-hero-copy">
            <span className="wq-kicker">Aptixon Infotech</span>
            <h1>
              Website Development –
              <br />
              <span>Customer Requirement Form</span>
            </h1>
            <p>
              Share your requirements with us to help prepare an accurate
              project estimation.
            </p>
          </div>
          <div className="wq-hero-art" aria-hidden="true">
            <Image
              className="wq-hero-image"
              src="/images/aptixon-infotech-hero.png"
              alt=""
              fill
              priority
              sizes="(max-width: 760px) 30vw, 340px"
            />
          </div>
        </div>
      </header>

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
      <form className="wq-card" onSubmit={handleSubmit} noValidate>
        <section className="wq-section">
          <div className="wq-section-heading">
            <span className="wq-section-icon" aria-hidden="true">
              <UserRound />
            </span>
            <h2>Customer Information</h2>
          </div>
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
                maxLength={255}
                autoComplete="email"
                placeholder="you@company.com"
                value={values.email}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? "wq-email-error" : undefined
                }
                onChange={(event) => setField("email", event.target.value)}
                onBlur={() => validateField("email")}
              />
              {fieldErrors.email && (
                <span
                  className="wq-field-error"
                  id="wq-email-error"
                  role="alert"
                >
                  {fieldErrors.email}
                </span>
              )}
            </div>
            <div className="wq-field">
              <label htmlFor="wq-age">
                Age <b>*</b>
              </label>
              <input
                id="wq-age"
                type="text"
                inputMode="numeric"
                pattern="[0-9]+"
                maxLength={3}
                required
                placeholder="18"
                value={values.age}
                aria-invalid={Boolean(fieldErrors.age)}
                aria-describedby={fieldErrors.age ? "wq-age-error" : undefined}
                onChange={(event) => setField("age", event.target.value)}
                onBlur={() => validateField("age")}
              />
              {fieldErrors.age && (
                <span className="wq-field-error" id="wq-age-error" role="alert">
                  {fieldErrors.age}
                </span>
              )}
            </div>
            <div className="wq-field">
              <label htmlFor="wq-phone">
                Mobile Number <b>*</b>
              </label>
              <input
                id="wq-phone"
                type="tel"
                required
                autoComplete="tel"
                maxLength={16}
                placeholder="Enter mobile no"
                value={values.phone}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "wq-phone-error" : undefined}
                onChange={(event) => setField("phone", event.target.value)}
                onBlur={() => validateField("phone")}
              />
              {fieldErrors.phone && (
                <span className="wq-field-error" id="wq-phone-error" role="alert">
                  {fieldErrors.phone}
                </span>
              )}
            </div>
            <div className="wq-field">
              <label htmlFor="wq-event-date">
                Event Date <b>*</b>
              </label>
              <input
                id="wq-event-date"
                type="date"
                required
                min={getLocalTodayIsoDate()}
                value={values.eventDate}
                aria-invalid={Boolean(fieldErrors.eventDate)}
                aria-describedby={
                  fieldErrors.eventDate ? "wq-event-date-error" : undefined
                }
                onChange={(event) => setField("eventDate", event.target.value)}
                onBlur={() => validateField("eventDate")}
              />
              {fieldErrors.eventDate && (
                <span
                  className="wq-field-error"
                  id="wq-event-date-error"
                  role="alert"
                >
                  {fieldErrors.eventDate}
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="wq-section">
          <div className="wq-section-heading">
            <span className="wq-section-icon" aria-hidden="true">
              <Layers3 />
            </span>
            <h2>Website Requirements</h2>
          </div>
          <div className="wq-grid">
            <div>
              {renderSelect(
                "wq-type",
                "1. What type of website do you need?",
                infotechQuoteOptions.websiteTypes,
                "websiteType",
              )}
            </div>
            <div>
              {renderSelect(
                "wq-pages",
                "2. How many pages do you require?",
                infotechQuoteOptions.pageCounts,
                "pageCount",
              )}
            </div>
            <div className="wq-field wq-full">
              <span className="wq-label">
              3. Which features should your website include? (Select all that
              apply) <b>*</b>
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
            <div>
              {renderSelect(
                "wq-budget",
                "4. What is your estimated budget?",
                infotechQuoteOptions.budgets,
                "budget",
              )}
            </div>
            <div>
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
          <div className="wq-section-heading">
            <span className="wq-section-icon" aria-hidden="true">
              <Code2 />
            </span>
            <h2>Additional Requirements</h2>
          </div>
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
