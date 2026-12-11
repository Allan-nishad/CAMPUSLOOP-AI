import { Amplify } from "aws-amplify";
import {
  confirmResetPassword as amplifyConfirmResetPassword,
  confirmSignUp as amplifyConfirmSignUp,
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser,
  resendSignUpCode as amplifyResendSignUpCode,
  resetPassword as amplifyResetPassword,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
} from "aws-amplify/auth";

const USER_POOL_ID = (import.meta.env.VITE_COGNITO_USER_POOL_ID || "").trim();
const CLIENT_ID = (import.meta.env.VITE_COGNITO_CLIENT_ID || "").trim();
const AWS_REGION = (import.meta.env.VITE_AWS_REGION || "ap-southeast-2").trim();

if (USER_POOL_ID && CLIENT_ID) {
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: USER_POOL_ID,
        userPoolClientId: CLIENT_ID,
      },
    },
  });
}

export function getCognitoConfig() {
  return {
    userPoolId: USER_POOL_ID,
    clientId: CLIENT_ID,
    region: AWS_REGION,
    configured: Boolean(USER_POOL_ID && CLIENT_ID),
  };
}

export async function signUp({ fullName, email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const res = await amplifySignUp({
    username: cleanEmail,
    password,
    options: {
      userAttributes: {
        email: cleanEmail,
        name: fullName.trim(),
      },
    },
  });
  return {
    userConfirmed: res.isSignUpComplete,
    nextStep: res.nextStep,
    username: cleanEmail,
  };
}

export async function confirmSignUp({ email, code }) {
  return amplifyConfirmSignUp({
    username: email.trim().toLowerCase(),
    confirmationCode: code.trim(),
  });
}

export async function resendSignUpCode(email) {
  return amplifyResendSignUpCode({
    username: email.trim().toLowerCase(),
  });
}

export async function getCurrentSession() {
  if (!USER_POOL_ID || !CLIENT_ID) return null;
  try {
    const current = await getCurrentUser();
    const session = await fetchAuthSession();
    const accessToken = session?.tokens?.accessToken?.toString();
    if (!accessToken) return null;

    let attrs = {};
    try {
      attrs = await fetchUserAttributes();
    } catch {
      attrs = {};
    }
    const idPayload = session?.tokens?.idToken?.payload || {};
    const sub = current.userId || idPayload.sub;
    const email = attrs.email || idPayload.email || "";
    const name = attrs.name || idPayload.name || (email ? email.split("@")[0] : "Student");

    return {
      accessToken,
      user: {
        sub,
        userId: `usr_${sub}`,
        email,
        name,
        emailVerified: String(attrs.email_verified || idPayload.email_verified || "true") === "true",
        campus: attrs["custom:campus"] || idPayload["custom:campus"] || "Main Campus",
      },
    };
  } catch {
    return null;
  }
}

export async function signIn({ email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const res = await amplifySignIn({
    username: cleanEmail,
    password,
    options: {
      authFlowType: "USER_SRP_AUTH",
    },
  });

  if (!res.isSignedIn) {
    return { isSignedIn: false, nextStep: res.nextStep };
  }
  const session = await getCurrentSession();
  return { isSignedIn: true, session };
}

export async function resetPassword(email) {
  return amplifyResetPassword({
    username: email.trim().toLowerCase(),
  });
}

export async function confirmResetPassword({ email, code, newPassword }) {
  return amplifyConfirmResetPassword({
    username: email.trim().toLowerCase(),
    confirmationCode: code.trim(),
    newPassword,
  });
}

export async function signOut() {
  if (!USER_POOL_ID || !CLIENT_ID) return;
  await amplifySignOut();
}
