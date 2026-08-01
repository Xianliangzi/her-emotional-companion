import React, { useState } from "react";

export default function AuthGate({ supabase }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const hasEmail = email.trim().length > 0;

  async function handleSubmit(event) {
    event.preventDefault();

    if (!hasEmail) {
      return;
    }

    setStatus("sending");
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        setStatus("error");
        setMessage("这封信暂时没有送出去，请稍后再试一次。");
        return;
      }

      setStatus("sent");
      setMessage("她已经把入口寄到你的邮箱里了。");
    } catch {
      setStatus("error");
      setMessage("这封信暂时没有送出去，请稍后再试一次。");
    }
  }

  return (
    <main className="void-shell void-shell--auth">
      <div className="ambient ambient--first" />
      <div className="ambient ambient--second" />
      <div className="horizon" />

      <a className="brand" href="/" aria-label="her.">
        her.
      </a>

      <section className="auth-panel" aria-labelledby="auth-title">
        <p className="state-label">私人树洞</p>
        <h1 id="auth-title">先确认这是你的记忆。</h1>
        <p>
          登录后，她只会读取属于你的心声、时间轴和亲近度。
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="auth-email">邮箱</label>
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
          <button
            className="quiet-button quiet-button--primary"
            type="submit"
            disabled={!hasEmail || status === "sending"}
          >
            {status === "sending" ? "正在送出入口" : "寄给我入口"}
          </button>
        </form>

        {message && (
          <p className={`auth-message auth-message--${status}`} role="status">
            {message}
          </p>
        )}
      </section>
    </main>
  );
}
