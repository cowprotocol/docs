import React from 'react';
import {HtmlClassNameProvider, useColorMode} from '@docusaurus/theme-common';
import {Buffer} from 'buffer';
global['Buffer'] = Buffer;

import SwaggerUI from 'swagger-ui-react';
import 'swagger-ui-react/swagger-ui.css';
import {CompactServersPlugin} from './CompactServers';

const plugins = [CompactServersPlugin];

export function SwaggerDoc(props) {
  const {colorMode} = useColorMode();

  // Swagger UI gates its dark stylesheet on a class on the root element.
  return (
    <HtmlClassNameProvider className={colorMode === 'dark' ? 'dark-mode' : ''}>
      <SwaggerUI plugins={plugins} {...props} />
    </HtmlClassNameProvider>
  );
}
