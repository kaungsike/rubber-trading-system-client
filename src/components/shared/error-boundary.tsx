"use client";

import { Component, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type ErrorBoundaryProps = {
  children: ReactNode;
  fallback?: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
  error: Error | null;
};

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch() {
    // Errors are surfaced via the fallback UI; logging is left to the host.
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const { fallback } = this.props;
      const error = this.state.error;

      const content: ReactNode =
        fallback ??
        (
          <Card>
            <CardHeader>
              <CardTitle className="text-destructive">
                Something went wrong
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p>{error?.message ?? "An unexpected error occurred."}</p>
              <Button type="button" onClick={this.handleReset}>
                Try again
              </Button>
            </CardContent>
          </Card>
        );

      return <>{content}</>;
    }

    return <>{this.props.children}</>;
  }
}
