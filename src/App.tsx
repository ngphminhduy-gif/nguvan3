/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { QuickPickerView } from './components/QuickPickerView';
import { ProjectorView } from './components/ProjectorView';
import { ConsoleView } from './components/ConsoleView';
import { FullScreenEditorView } from './components/FullScreenEditorView';
import { SurveyView } from './components/SurveyView';
import { parseHashRoute } from './utils/routing';
import type { AppRoute } from './types/survey';

function getCurrentRoute(): AppRoute {
  if (typeof window === 'undefined') return { view: 'picker' };
  return parseHashRoute(window.location.hash, window.location.search);
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getCurrentRoute);

  useEffect(() => {
    const syncRoute = () => {
      setRoute(getCurrentRoute());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  return (
    <ErrorBoundary>
      {route.view === 'chieu' && <ProjectorView />}
      {route.view === 'dieu-hanh-sua' && <FullScreenEditorView />}
      {route.view === 'dieu-hanh' && (
        <ConsoleView autoRehearsal={route.autoRehearsal} />
      )}
      {route.view === 'khao-sat' && <SurveyView round={route.round} />}
      {route.view === 'picker' && <QuickPickerView />}
    </ErrorBoundary>
  );
}
