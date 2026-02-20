/*
 * <license header>
 * Registers an Active Pages dashboard widget per
 * https://developer.adobe.com/uix/docs/services/aem-experience-hub/api/dashboard/
 */

import { useEffect } from 'react';
import { Text } from '@adobe/react-spectrum';
import { register } from '@adobe/uix-guest';
import { extensionId } from './Constants';

let metadata = {};
try {
  metadata = require('../../../src/app-metadata.json');
} catch (e) {
  console.warn('[ActivePages Extension] Could not load app-metadata.json:', e.message);
}

const LOG_PREFIX = '[ActivePages Extension]';

function ExtensionRegistration() {
  useEffect(() => {
    const isInIframe = window.self !== window.top;
    console.info(`${LOG_PREFIX} ExtensionRegistration mounted`);
    console.info(`${LOG_PREFIX} URL: ${window.location.href}`);
    console.info(`${LOG_PREFIX} In Experience Hub iframe: ${isInIframe} (must be true for register() to succeed)`);
    if (!isInIframe) {
      console.warn(
        `${LOG_PREFIX} Running standalone – register() requires the host. ` +
          'Load from Experience Hub with ?devMode=true&ext=https://localhost:9080 in the URL.'
      );
    }

    const init = async () => {
      console.info(`${LOG_PREFIX} Calling register()...`);
      const widgetUrl = '/index.html#/active-pages';
      try {
        await register({
          id: extensionId,
          metadata,
          methods: {
            dashboard: {
              getWidget() {
                console.info(`${LOG_PREFIX} getWidget() called by host – providing widget config`);
                return {
                  id: `${extensionId}-widget`,
                  title: 'Active Pages',
                  description: 'Pages currently being edited in Universal Editor and who is editing them.',
                  url: widgetUrl,
                  widgetSize: {
                    defaultWidth: 8,
                    defaultHeight: 6,
                  },
                  hideWidgetHeader: false,
                };
              },
            },
          },
        });
        console.info(`${LOG_PREFIX} register() resolved – extension (${extensionId}) registered successfully`);
      } catch (err) {
        console.error(`${LOG_PREFIX} register() failed:`, err);
        throw err;
      }
    };
    init().catch((err) => console.error(`${LOG_PREFIX} init error:`, err));
  }, []);

  return <Text>Extension registered. Add the Active Pages widget from the dashboard customization.</Text>;
}

export default ExtensionRegistration;
