/*
 * <license header>
 */

import React, { createContext, useContext, useEffect } from 'react';
import ErrorBoundary from 'react-error-boundary';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import ExtensionRegistration from './ExtensionRegistration';
import ActivePagesView from './ActivePagesView';

export const ImsContext = createContext({});

function App(props) {
  const runtime = props.runtime || { on: () => {} };
  const ims = props.ims || {};

  useEffect(() => {
    runtime.on('configuration', ({ imsOrg, imsToken, locale }) => {
      console.info('[ActivePages Extension] configuration change', { imsOrg, locale });
    });
    runtime.on('history', ({ type, path }) => {
      console.info('[ActivePages Extension] history change', { type, path });
    });
  }, [runtime]);

  return (
    <ImsContext.Provider value={ims}>
      <Router>
        <ErrorBoundary onError={onError} FallbackComponent={fallbackComponent}>
          <Routes>
            <Route index element={<ExtensionRegistration />} />
            <Route path="index.html" element={<ExtensionRegistration />} />
            <Route path="active-pages" element={<ActivePagesView />} />
          </Routes>
        </ErrorBoundary>
      </Router>
    </ImsContext.Provider>
  );

  function onError() {}
  function fallbackComponent({ componentStack, error }) {
    return (
      <div style={{ padding: 20, textAlign: 'center' }}>
        <h1>Something went wrong</h1>
        <pre>{componentStack + '\n' + error.message}</pre>
      </div>
    );
  }
}

export default App;
