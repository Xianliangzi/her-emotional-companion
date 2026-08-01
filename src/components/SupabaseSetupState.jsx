import React from "react";

export default function SupabaseSetupState() {
  return (
    <main className="void-shell void-shell--auth">
      <div className="ambient ambient--first" />
      <div className="ambient ambient--second" />
      <div className="horizon" />

      <a className="brand" href="/" aria-label="her.">
        her.
      </a>

      <section className="auth-panel" aria-labelledby="setup-title">
        <p className="state-label">还差一枚钥匙</p>
        <h1 id="setup-title">账号系统已经接好，等你填 Supabase 配置。</h1>
        <p>
          在本地 `.env` 里填入 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`，
          重启开发服务器后，就会先登录再进入她的记忆空间。
        </p>
      </section>
    </main>
  );
}
