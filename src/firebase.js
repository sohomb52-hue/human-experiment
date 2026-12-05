import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken as getAppCheckToken } from "firebase/app-check";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let appCheckInstance = null;
const configuredAppCheckKey =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_FIREBASE_APP_CHECK_SITE_KEY) ||
  firebaseConfig.recaptchaSiteKey ||
  "";

if (typeof window !== "undefined" && configuredAppCheckKey && String(configuredAppCheckKey).trim()) {
  try {
    appCheckInstance = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(String(configuredAppCheckKey).trim()),
      isTokenAutoRefreshEnabled: true
    });
  } catch (err) {
    console.warn("Firebase App Check initialization skipped:", err instanceof Error ? err.message : err);
  }
}

async function getClientAuthHeaders(forceRefresh = false) {
  const user = auth.currentUser;
  if (!user) {
    return { authenticated: false, headers: {} };
  }
  const idToken = await user.getIdToken(forceRefresh);
  const headers = {
    Authorization: `Bearer ${idToken}`
  };
  if (appCheckInstance) {
    try {
      const appCheckResult = await getAppCheckToken(appCheckInstance, false);
      if (appCheckResult?.token) {
        headers["X-Firebase-AppCheck"] = appCheckResult.token;
      }
    } catch {
      // Optional unless FIREBASE_APP_CHECK_ENFORCE is enabled on backend
    }
  }
  return { authenticated: true, headers };
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
void testConnection();

var OperationType = /* @__PURE__ */ ((OperationType2) => {
  OperationType2["CREATE"] = "create";
  OperationType2["UPDATE"] = "update";
  OperationType2["DELETE"] = "delete";
  OperationType2["LIST"] = "list";
  OperationType2["GET"] = "get";
  OperationType2["WRITE"] = "write";
  return OperationType2;
})(OperationType || {});

function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email
      })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

async function signOutUser() {
  await signOut(auth);
}

export {
  OperationType,
  auth,
  db,
  getClientAuthHeaders,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
  testConnection
};
