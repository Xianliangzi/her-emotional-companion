import React, { useState } from "react";
import { auth } from "../lib/cloudbaseClient.js";

export default function AuthGate() {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [signUpData, setSignUpData] = useState(null);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const hasEmail = email.trim().length > 0;
  const hasPassword = password.trim().length > 0;
  const canSubmit =
    hasEmail && hasPassword && password.length >= 8;

  async function handleSignIn(event) {
    event.preventDefault();
    if (!canSubmit) return;

    setStatus("sending");
    setMessage("");

    try {
      const { error } = await auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setStatus("error");
        setMessage(error.message || "登录失败，请稍后再试。");
        return;
      }

      setStatus("sent");
      setMessage("她认出你了。");
    } catch {
      setStatus("error");
      setMessage("暂时无法连接到她，请检查网络后再试。");
    }
  }

  async function handleSendCode(event) {
    event.preventDefault();
    if (!canSubmit) return;

    setStatus("sending");
    setMessage("");

    try {
      const { data, error } = await auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) {
        setStatus("error");
        setMessage(error.message || "发送验证码失败，请稍后再试。");
        return;
      }

      setSignUpData(data);
      setStatus("sent");
      setMessage("验证码已寄到你的邮箱，输入后就能进入她的空间。");
    } catch {
      setStatus("error");
      setMessage("暂时无法寄出验证码，请检查网络后再试。");
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    if (!otp.trim() || !signUpData) return;

    setStatus("sending");
    setMessage("");

    try {
      const { error } = await signUpData.verifyOtp({
        token: otp.trim(),
      });

      if (error) {
        setStatus("error");
        setMessage(error.message || "验证码不正确，再试一次。");
        return;
      }

      setStatus("sent");
      setMessage("她认出你了。");
    } catch {
      setStatus("error");
      setMessage("暂时无法确认验证码，请检查网络后再试。");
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
        <h1 id="auth-title">
          {mode === "signin"
            ? "先确认这是你的记忆。"
            : signUpData
              ? "她把验证码寄给你了。"
              : "把你的邮箱留给她。"}
        </h1>
        <p>
          {mode === "signin"
            ? "登录后，她只会读取属于你的心声、时间轴和亲近度。"
            : signUpData
              ? "去邮箱找到验证码，填进来就行。"
              : "注册后她会寄一个验证码到你的邮箱。"}
        </p>

        {!signUpData && (
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === "signin" ? "auth-tab--active" : ""}`}
              onClick={() => {
                setMode("signin");
                setStatus("idle");
                setMessage("");
              }}
            >
              登录
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === "signup" ? "auth-tab--active" : ""}`}
              onClick={() => {
                setMode("signup");
                setStatus("idle");
                setMessage("");
              }}
            >
              注册
            </button>
          </div>
        )}

        {/* Sign in form */}
        {mode === "signin" && !signUpData && (
          <form className="auth-form" onSubmit={handleSignIn}>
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
            <label htmlFor="auth-password">密码</label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="至少 8 位，含字母和数字"
              autoComplete="current-password"
              required
            />
            <button
              className="quiet-button quiet-button--primary"
              type="submit"
              disabled={!canSubmit || status === "sending"}
            >
              {status === "sending" ? "正在送出入口" : "打开她的门"}
            </button>
          </form>
        )}

        {/* Sign up step 1: send code */}
        {mode === "signup" && !signUpData && (
          <form className="auth-form" onSubmit={handleSendCode}>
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
            <label htmlFor="auth-password">密码</label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="至少 8 位，含字母和数字"
              autoComplete="new-password"
              required
            />
            <button
              className="quiet-button quiet-button--primary"
              type="submit"
              disabled={!canSubmit || status === "sending"}
            >
              {status === "sending" ? "正在寄出" : "发送验证码"}
            </button>
          </form>
        )}

        {/* Sign up step 2: verify OTP */}
        {signUpData && (
          <form className="auth-form" onSubmit={handleVerifyOtp}>
            <label htmlFor="auth-otp">验证码</label>
            <input
              id="auth-otp"
              type="text"
              value={otp}
              onChange={(event) => setOtp(event.target.value)}
              placeholder="输入邮箱收到的验证码"
              autoFocus
              required
            />
            <button
              className="quiet-button quiet-button--primary"
              type="submit"
              disabled={!otp.trim() || status === "sending"}
            >
              {status === "sending" ? "正在确认" : "验证"}
            </button>
            <button
              type="button"
              className="quiet-button"
              onClick={() => {
                setSignUpData(null);
                setOtp("");
                setStatus("idle");
                setMessage("");
              }}
            >
              返回
            </button>
          </form>
        )}

        {message && (
          <p className={`auth-message auth-message--${status}`} role="status">
            {message}
          </p>
        )}
      </section>
    </main>
  );
}
