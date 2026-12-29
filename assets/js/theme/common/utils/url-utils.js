import Url from 'url';

const encodeKey = key => encodeURIComponent(key).replace(/%5B/g, '[').replace(/%5D/g, ']');

const decodeFormComponent = (component) => {
    const withSpaces = component.replace(/\+/g, ' ');

    try {
        return decodeURIComponent(withSpaces);
    } catch (e) {
        return withSpaces;
    }
};

const urlUtils = {
    getUrl: () => `${window.location.pathname}${window.location.search}`,

    goToUrl: (url) => {
        window.history.pushState({}, document.title, url);
        $(window).trigger('statechange');
    },

    replaceParams: (url, params) => {
        const parsed = Url.parse(url, true);
        let param;

        // Let the formatter use the query object to build the new url
        parsed.search = null;

        for (param in params) {
            if (params.hasOwnProperty(param)) {
                parsed.query[param] = params[param];
            }
        }

        return Url.format(parsed);
    },

    buildQueryString: (queryData) => {
        const pairs = [];

        Object.keys(queryData).forEach((key) => {
            const encodedKey = encodeKey(key);
            const values = Array.isArray(queryData[key]) ? [...new Set(queryData[key])] : [queryData[key]];

            values.forEach((value) => pairs.push(`${encodedKey}=${encodeURIComponent(value)}`));
        });

        return pairs.join('&');
    },

    parseQueryParams: (queryData) => {
        const params = {};

        for (let i = 0; i < queryData.length; i++) {
            const separatorIndex = queryData[i].indexOf('=');
            const rawKey = separatorIndex === -1 ? queryData[i] : queryData[i].slice(0, separatorIndex);
            const rawValue = separatorIndex === -1 ? undefined : queryData[i].slice(separatorIndex + 1);
            const key = decodeFormComponent(rawKey);
            const value = rawValue === undefined ? rawValue : decodeFormComponent(rawValue);

            if (key in params) {
                if (Array.isArray(params[key])) {
                    params[key].push(value);
                } else {
                    params[key] = [params[key], value];
                }
            } else {
                params[key] = value;
            }
        }

        return params;
    },
};

export default urlUtils;
