import { createRouter } from "@solidjs/router";
import { lazy } from "solid-js";
import RequireAuth from "@/components/RequireAuth";
import Home from "@/routes/Home";

// Lazy routes are split into their own chunks and loaded on first visit.
const About = lazy(() => import("@/routes/About"));
const NotFound = lazy(() => import("@/routes/NotFound"));
const Login = lazy(() => import("@/routes/Login"));
const Signup = lazy(() => import("@/routes/Signup"));
const ForgotPassword = lazy(() => import("@/routes/ForgotPassword"));
const ResetPassword = lazy(() => import("@/routes/ResetPassword"));

export const Router = createRouter({
  routes: [
    {
      component: RequireAuth,
      children: [{ path: "/", component: Home }],
    },
    { path: "/about", component: About },
    { path: "/login", component: Login },
    { path: "/signup", component: Signup },
    { path: "/forgot-password", component: ForgotPassword },
    { path: "/reset-password", component: ResetPassword },
    { path: "*404", component: NotFound },
  ],
});

export const { paths } = Router;
