import cloudbase from "@cloudbase/js-sdk";

const envId = import.meta.env.VITE_CLOUDBASE_ENV || "";
const accessKey = import.meta.env.VITE_CLOUDBASE_ACCESS_KEY || "";

export const isCloudBaseConfigured = Boolean(envId);

const app = isCloudBaseConfigured
  ? cloudbase.init({
      env: envId,
      accessKey: accessKey || undefined,
    })
  : null;

// app.auth is a function that returns an auth instance
export const auth = isCloudBaseConfigured
  ? app.auth({ persistence: "local" })
  : null;

export const db = isCloudBaseConfigured ? app.database() : null;
