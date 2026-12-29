import Url from 'url';
import urlUtil from '../../../theme/common/utils/url-utils';

describe('Url Utilities', () => {
    describe('urlUtils', () => {
        it('should replace parameters in a url', () => {
            const baseUrl = 'http://www.example.com/?foo=bar';
            const expectedUrl = 'http://www.example.com/?foo=bar2&test=someOtherVar';

            const targetUrl = urlUtil.replaceParams(baseUrl, {
                foo: 'bar2',
                test: 'someOtherVar',
            });

            expect(targetUrl).toEqual(expectedUrl);
        });

        it('should build a query string', () => {
            const parameters = {
                foo: ['bar', 'bar2'],
                test: 'someOtherVar',
            };
            const expectedQueryString = 'foo=bar&foo=bar2&test=someOtherVar';
            const queryString = urlUtil.buildQueryString(parameters);

            expect(queryString).toEqual(expectedQueryString);
        });

        it('should encode special characters in keys and values', () => {
            const parameters = {
                search_query: '80% ar',
                'Fabric Type[]': ['100% Cotton', 'A&B', '51%+Cotton / 49%+Polyester'],
                anchor: '#top',
            };
            const expectedQueryString = 'search_query=80%25%20ar'
                + '&Fabric%20Type[]=100%25%20Cotton'
                + '&Fabric%20Type[]=A%26B'
                + '&Fabric%20Type[]=51%25%2BCotton%20%2F%2049%25%2BPolyester'
                + '&anchor=%23top';

            expect(urlUtil.buildQueryString(parameters)).toEqual(expectedQueryString);
        });

        it('should not repeat equal values of an array parameter', () => {
            const parameters = {
                section: ['product', 'product', 'content', 'product'],
            };

            expect(urlUtil.buildQueryString(parameters)).toEqual('section=product&section=content');
        });

        it('should round-trip a query with special characters through parse and build', () => {
            const url = Url.parse('/search.php?search_query=80%25%20ar&Fabric+Type[]=A%26B&Fabric+Type[]=100%25+Cotton', true);
            const queryString = urlUtil.buildQueryString({ ...url.query });

            expect(queryString).toEqual('search_query=80%25%20ar&Fabric%20Type[]=A%26B&Fabric%20Type[]=100%25%20Cotton');
        });

        it('should decode the serialized form values when parsing', () => {
            const queryInput = ['price_min=1%2C5', 'sort=price+asc', 'q=100%25%20pure', 'bad=%E0%A4%A'];
            const expectedResult = {
                price_min: '1,5',
                sort: 'price asc',
                q: '100% pure',
                bad: '%E0%A4%A',
            };

            expect(urlUtil.parseQueryParams(queryInput)).toEqual(expectedResult);
        });

        it('should skip empty values and null or undefined values when building', () => {
            const parameters = {
                empty: '',
                missing: undefined,
                nothing: null,
                list: ['a', undefined, null, 'b'],
            };

            expect(urlUtil.buildQueryString(parameters)).toEqual('empty=&list=a&list=b');
        });

        it('should not throw on lone surrogates when building', () => {
            expect(urlUtil.buildQueryString({ q: 'a\uD800b' })).toEqual('q=a%EF%BF%BDb');
        });

        it('should ignore empty keys and treat a key without a value as an empty string', () => {
            expect(urlUtil.parseQueryParams([''])).toEqual({});
            expect(urlUtil.parseQueryParams(['flag', '=x', 'a=1'])).toEqual({ flag: '', a: '1' });
        });

        it('should not treat inherited object properties as repeated keys', () => {
            const params = urlUtil.parseQueryParams(['constructor=1', 'toString=2', '__proto__=3']);

            expect(Object.keys(params)).toEqual(['constructor', 'toString']);
            expect(params.constructor).toEqual('1');
            expect(params.toString).toEqual('2');
        });

        it('should merge repeated keys that differ only by encoding', () => {
            expect(urlUtil.parseQueryParams(['a%5B%5D=1', 'a[]=2'])).toEqual({ 'a[]': ['1', '2'] });
        });

        it('should parse the input query params from the input array and return the query string object', () => {
            const queryInput = [
                'brand[]=38',
                'brand[]=39',
                'brand[]=40',
                'search_query=',
                'min_price=15',
                'max_price=40',
            ];
            const expectedResult = {
                'brand[]': ['38', '39', '40'],
                max_price: '40',
                min_price: '15',
                search_query: '',
            };
            const queryStringObj = urlUtil.parseQueryParams(queryInput);

            expect(queryStringObj).toEqual(expectedResult);
        });
    });
});
