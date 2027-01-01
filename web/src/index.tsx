import { render } from "@solidjs/web";
import { Loading } from "solid-js";
import Layout from "@/components/Layout";
import { AuthProvider } from "@/lib/auth";
import { reportError } from "@/lib/errors";
import { Router } from "@/router";
import "./index.css";

// Anything thrown outside a component or a handled promise.
window.addEventListener("error", (event) => reportError(event.error ?? event.message));
window.addEventListener("unhandledrejection", (event) => reportError(event.reason));

const root = document.getElementById("root");
if (!root) throw new Error("#root element not found");

render(
  () => (
    <AuthProvider>
      <Router>
        {(props) => (
          <Layout {...props}>
            <Loading
              fallback={<p class="py-16 text-center text-sm text-muted-foreground">Loading…</p>}
            >
              {props.children}
            </Loading>
          </Layout>
        )}
      </Router>
    </AuthProvider>
  ),
  root,
);
