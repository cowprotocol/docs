import React from 'react';

export function CompactServersPlugin() {
  return {
    wrapComponents: {
      Servers: (Original) => function ResponsiveServers(props) {
        const {servers, currentServer, setSelectedServer} = props;
        const options = servers.valueSeq().toArray();

        if (!options.length || options.some(server =>
          !server.get('description') || server.get('variables')?.size
        )) {
          return <Original {...props} />;
        }

        const selected = options.find(server => server.get('url') === currentServer) ?? options[0];
        const selectedUrl = selected.get('url');

        return (
          <>
            {/* Keep Swagger's selector mounted so it continues to initialize server state. */}
            <div className="cow-swagger-servers-full">
              <Original {...props} />
            </div>
            <div className="servers cow-swagger-servers-compact">
              <label>
                <select aria-label="Servers" value={selectedUrl} onChange={event => setSelectedServer(event.target.value)}>
                  {options.map(server =>
                    <option key={server.get('url')} value={server.get('url')}>
                      {server.get('description')}
                    </option>
                  )}
                </select>
              </label>
              <div className="cow-swagger-server-address">{selectedUrl}</div>
            </div>
          </>
        );
      },
    },
  };
}
