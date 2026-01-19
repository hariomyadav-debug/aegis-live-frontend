"use client";
import { Provider } from "react-redux";
import { store } from "./store/store";
import { GoogleOAuthProvider } from "@react-oauth/google";
import ListenAllEvents from "./socket/ListenAllEvents";
import QueryProvider from "./QueryProvider";
import { ReactNode } from "react";

export default function StoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_SIGNIN_ID!}>
      <Provider store={store}>
        <QueryProvider>
          <ListenAllEvents />
          {children}
        </QueryProvider>
      </Provider>
    </GoogleOAuthProvider>
  );
}
