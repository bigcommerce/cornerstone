import Url from 'url';

const replaceLoneSurrogates = value => Array.from(String(value), char => (/[\uD800-\uDFFF]/.test(char) ? '\uFFFD' : char)).join('');

const encodeComponent = (value) => {
    try {
        return encodeURIComponent(value);
    } catch (e) {
        return encodeURIComponent(replaceLoneSurrogates(value));
    }
};

const encodeKey = key => encodeComponent(key).replace(/%5B/g, '[').replace(/%5D/g, ']');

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

            values
                .filter(value => value !== undefined && value !== null)
                .forEach(value => pairs.push(`${encodedKey}=${encodeComponent(value)}`));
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
            const value = rawValue === undefined ? '' : decodeFormComponent(rawValue);

            if (key !== '' && key !== '__proto__') {
                if (Object.prototype.hasOwnProperty.call(params, key)) {
                    params[key] = [].concat(params[key], value);
                } else {
                    params[key] = value;
                }
            }
        }

        return params;
    },
};

export default urlUtils;
