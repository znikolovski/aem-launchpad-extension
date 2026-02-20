/*
 * <license header>
 * Aligned with aem-experience-hub-ext-tpl:
 * https://github.com/adobe/aem-experience-hub-ext-tpl/blob/main/src/templates/src/aem-launchpad-1/web-src/src/index.js
 */

import 'core-js/stable';
import 'regenerator-runtime/runtime';
import React from 'react';
import ReactDOM from 'react-dom';

import Runtime, { init } from '@adobe/exc-app';

import App from './components/App';
import './index.css';

window.React = require('react');

/* Bootstrap the app and integrate with the Adobe Experience Cloud Shell */
try {
  require('./exc-runtime');
  init(bootstrapInExcShell);
} catch (e) {
  console.info('[ActivePages Extension] Not in Experience Cloud Shell, using fallback bootstrap:', e.message);
  bootstrapRaw();
}

function bootstrapRaw() {
  const mockRuntime = { on: () => {} };
  const mockIms = {};
  ReactDOM.render(
    <App runtime={mockRuntime} ims={mockIms} />,
    document.getElementById('root')
  );
}

function bootstrapInExcShell() {
  const runtime = Runtime();

  runtime.on('ready', ({ imsOrg, imsToken, imsProfile, locale }) => {
    runtime.done();
    console.info('[ActivePages Extension] Experience Cloud Shell ready');
    const ims = {
      profile: imsProfile,
      org: imsOrg,
      token: imsToken
    };
    ReactDOM.render(
      <App runtime={runtime} ims={ims} />,
      document.getElementById('root')
    );
  });

  runtime.solution = {
    icon: 'AdobeExperienceCloud',
    title: 'Active Pages',
    shortTitle: 'Active'
  };
  runtime.title = 'Active Pages';
}
