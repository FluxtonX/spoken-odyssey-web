"use client";

import { useState } from "react";
import { subscribeToNewsletter } from "@/services/backend";

export default function useNewsletterSignup() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [subscriptionStatus, setSubscriptionStatus] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubscribe = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubscriptionStatus("");
    try {
      const response = await subscribeToNewsletter(fullName, email);
      setSubscriptionStatus(response?.message || "Successfully subscribed to the newsletter.");
      setFullName("");
      setEmail("");
    } catch (error) {
      setSubscriptionStatus(error?.status
        ? error.message
        : "Could not reach the server. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    fullName,
    email,
    subscriptionStatus,
    isSubmitting,
    setFullName,
    setEmail,
    handleSubscribe,
  };
}
