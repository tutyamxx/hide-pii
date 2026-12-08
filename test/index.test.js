const hidePii = require('../index.js');

describe('hidePii', () => {
    test('Should mask standalone emails and preserve domain', () => {
        expect(hidePii('alex.smith@gmail.com')).toBe('al*****@gmail.com');
        expect(hidePii('a@b.com')).toBe('a*****@b.com');
    });

    test('Should handle null, undefined, and non-string primitives', () => {
        expect(hidePii(null)).toBe('');
        expect(hidePii(undefined)).toBe('');
        expect(hidePii(12345)).toBe('12345');
        expect(hidePii(true)).toBe('true');
    });

    test('Should redact sensitive keys and mask strings in objects', () => {
        const input = {
            username: 'dev_user',
            password: 'super-secret-password',
            email: 'dev@test.local',
            api_key: '123-456'
        };
        const result = hidePii(input);

        expect(result.password).toBe('[REDACTED]');
        expect(result.api_key).toBe('[REDACTED]');
        expect(result.email).toBe('de*****@test.local');
        expect(result.username).toBe('dev_user');
    });

    test('Should deeply traverse nested structures', () => {
        const complex = {
            level1: {
                level2: {
                    secret: 'shhh',
                    contact: 'nested@mail.com'
                },
                list: ['simple', 'user@service.io']
            }
        };
        const result = hidePii(complex);

        expect(result.level1.level2.secret).toBe('[REDACTED]');
        expect(result.level1.level2.contact).toBe('ne*****@mail.com');
        expect(result.level1.list[1]).toBe('us*****@service.io');
    });

    test('Should process arrays of objects', () => {
        const users = [
            { id: 1, token: 'abc' },
            { id: 2, token: 'def' }
        ];
        const result = hidePii(users);

        expect(result[0].token).toBe('[REDACTED]');
        expect(result[1].token).toBe('[REDACTED]');
    });

    test('Should respect custom placeholder option', () => {
        const input = { password: '123' };
        const result = hidePii(input, { placeholder: 'HIDDEN_VAL' });

        expect(result.password).toBe('HIDDEN_VAL');
    });

    test('Should not mutate the original input', () => {
        const original = { key: 'secret', nested: { email: 'a@b.com' } };
        const copy = JSON.parse(JSON.stringify(original));

        hidePii(original);
        expect(original).toEqual(copy);
    });

    test('Should use the lock emoji as a placeholder', () => {
        const input = { apiKey: 'secret-123', token: 'bearer-456' };
        const result = hidePii(input, { placeholder: '🔒' });

        expect(result.apiKey).toBe('🔒');
        expect(result.token).toBe('🔒');
    });

    test('Should handle extremely deep nesting (10+ levels)', () => {
        const deep = { a: { b: { c: { d: { e: { f: { g: { h: { secret: 'found-me' } } } } } } } } };
        const result = hidePii(deep, { placeholder: '🔒' });

        expect(result.a.b.c.d.e.f.g.h.secret).toBe('🔒');
    });

    test('Should mask emails inside mixed arrays', () => {
        const mixed = [
            'plain string',
            'user@domain.com',
            { email: 'admin@system.com' },
            ['nested-email@work.com']
        ];
        const result = hidePii(mixed, { placeholder: '🔒' });

        expect(result[1]).toBe('us*****@domain.com');
        expect(result[2].email).toBe('ad*****@system.com');
        expect(result[3][0]).toBe('ne*****@work.com');
    });

    test('Should return empty structures for empty inputs', () => {
        expect(hidePii({})).toEqual({});
        expect(hidePii([])).toEqual([]);
        expect(hidePii('')).toBe('');
    });

    test('Should catch various "secret" key permutations', () => {
        const input = {
            MY_SECRET: 'val',
            user_password: 'val',
            AccessToken: 'val',
            SUPER_KEY: 'val'
        };
        const result = hidePii(input, { placeholder: '🔒' });

        expect(result.MY_SECRET).toBe('🔒');
        expect(result.user_password).toBe('🔒');
        expect(result.AccessToken).toBe('🔒');
        expect(result.SUPER_KEY).toBe('🔒');
    });

    test('Should not mask strings that look like emails but are not', () => {
        const safeStrings = [
            'not-an-email',
            '@@@',
            'name@domain', // --| Missing TLD
            'just.a.string.with.dots'
        ];

        safeStrings.forEach(str => expect(hidePii(str)).toBe(str));
    });

    test('Should catch credit card numbers', () => {
        const input = "Pay with my Visa 4111111111111111";
        expect(hidePii(input)).toContain('*****');
    });

    test('Should catch database credentials in URLs', () => {
        const dbUrl = "mongodb://admin:P@ssword123@localhost:27017/db";
        const result = hidePii(dbUrl);

        expect(result).not.toContain('P@ssword123');
    });

    test('Should catch Bearer tokens in strings', () => {
        const header = "Authorization: Bearer 1a2b3c4d5e6f7g8h9i0j1k2l3m4n5o6p";

        expect(hidePii(header)).toContain('Bearer');
        expect(hidePii(header)).not.toContain('1a2b3c4d5e6f7g8h9i0j1k2l3m4n5o6p');
    });

    // --| Section: Module Exports
    test('Should expose a callable CommonJS export', () => {
        expect(typeof hidePii).toBe('function');
    });

    test('Should expose the same function as an ESM default export', () => {
        expect(hidePii.default).toBe(hidePii);
    });

    // --| Section: Additional Primitive Coverage
    test('Should handle missing arguments', () => {
        expect(hidePii()).toBe('');
    });

    test('Should handle additional non-string primitives', () => {
        expect(hidePii(false)).toBe('false');
        expect(hidePii(0)).toBe('0');
        expect(hidePii(-123)).toBe('-123');
        expect(hidePii(NaN)).toBe('NaN');
        expect(hidePii(Infinity)).toBe('Infinity');
        expect(hidePii(-Infinity)).toBe('-Infinity');
        expect(hidePii(BigInt(123))).toBe('123');
        expect(hidePii(Symbol('example'))).toBe('Symbol(example)');
    });

    test('Should preserve whitespace-only strings', () => {
        expect(hidePii('   ')).toBe('   ');
        expect(hidePii('\t\n')).toBe('\t\n');
    });

    test('Should handle primitive values inside nested structures', () => {
        const input = {
            count: 123,
            active: true,
            disabled: false,
            missing: undefined,
            empty: null,
            zero: 0,
            values: [1, false, null, undefined]
        };

        expect(hidePii(input)).toEqual({
            count: '123',
            active: 'true',
            disabled: 'false',
            missing: '',
            empty: '',
            zero: '0',
            values: ['1', 'false', '', '']
        });
    });

    // --| Section: Options and Fallbacks
    test('Should handle explicitly undefined options', () => {
        expect(hidePii({ password: 'secret' }, undefined)).toEqual({
            password: '[REDACTED]'
        });

        expect(hidePii('john@example.com', undefined)).toBe('jo*****@example.com');
    });

    test('Should handle null options', () => {
        expect(hidePii({ password: 'secret' }, null)).toEqual({
            password: '[REDACTED]'
        });

        expect(hidePii('john@example.com', null)).toBe('jo*****@example.com');
    });

    test('Should fall back to the default placeholder for nullish values', () => {
        expect(hidePii({ password: 'secret' }, { placeholder: null })).toEqual({
            password: '[REDACTED]'
        });

        expect(hidePii({ password: 'secret' }, { placeholder: undefined })).toEqual({
            password: '[REDACTED]'
        });
    });

    test('Should respect falsy but non-nullish placeholders', () => {
        expect(hidePii({ password: 'secret' }, { placeholder: '' })).toEqual({
            password: ''
        });

        expect(hidePii({ password: 'secret' }, { placeholder: false })).toEqual({
            password: false
        });

        expect(hidePii({ password: 'secret' }, { placeholder: 0 })).toEqual({
            password: 0
        });
    });

    test('Should fall back to the default mask character for nullish values', () => {
        expect(hidePii('john@example.com', { maskChar: null })).toBe('jo*****@example.com');
        expect(hidePii('john@example.com', { maskChar: undefined })).toBe('jo*****@example.com');
    });

    // --| Section: Custom Mask Characters
    test('Should respect a custom mask character for emails', () => {
        expect(hidePii('john@example.com', { maskChar: '#' })).toBe('jo#####@example.com');
        expect(hidePii('john@example.com', { maskChar: 'X' })).toBe('joXXXXX@example.com');
        expect(hidePii('john@example.com', { maskChar: '🔒' })).toBe('jo🔒🔒🔒🔒🔒@example.com');
    });

    test('Should respect a custom mask character for credit cards', () => {
        expect(hidePii('4111111111111111', { maskChar: '#' })).toBe('#'.repeat(16));
    });

    test('Should respect a custom mask character for secret tokens', () => {
        expect(hidePii('Bearer abc123', { maskChar: '#' })).toBe('Bearer ##########');
    });

    test('Should respect a custom mask character for connection strings', () => {
        const input = 'postgres://admin:secret@localhost/db';

        expect(hidePii(input, { maskChar: '#' })).toBe('#'.repeat(input.length));
    });

    test('Should respect a custom mask character for IPv4 addresses', () => {
        const input = '192.168.1.1';

        expect(hidePii(input, { maskChar: '#' })).toBe('#'.repeat(input.length));
    });

    test('Should handle an empty mask character', () => {
        expect(hidePii('john@example.com', { maskChar: '' })).toBe('jo@example.com');
        expect(hidePii('4111111111111111', { maskChar: '' })).toBe('');
        expect(hidePii('Bearer abc123', { maskChar: '' })).toBe('Bearer ');
        expect(hidePii('192.168.1.1', { maskChar: '' })).toBe('');
    });

    test('Should handle multi-character masks', () => {
        expect(hidePii('john@example.com', { maskChar: 'AB' })).toBe('joABABABABAB@example.com');
    });

    test('Should propagate custom options through nested structures', () => {
        const input = {
            password: 'secret',
            nested: {
                token: 'abc123',
                email: 'john@example.com',
                address: '127.0.0.1',
                values: ['Bearer abc123', '4111111111111111']
            }
        };

        expect(hidePii(input, {
            placeholder: '🔒',
            maskChar: '#'
        })).toEqual({
            password: '🔒',
            nested: {
                token: '🔒',
                email: 'jo#####@example.com',
                address: '#'.repeat('127.0.0.1'.length),
                values: ['Bearer ##########', '#'.repeat(16)]
            }
        });
    });

    // --| Section: Additional Email Coverage
    test.each([
        ['a@example.com', 'a*****@example.com'],
        ['ab@example.com', 'ab*****@example.com'],
        ['abc@example.com', 'ab*****@example.com'],
        ['JOHN@EXAMPLE.COM', 'JO*****@EXAMPLE.COM'],
        ['john.doe@example.com', 'jo*****@example.com'],
        ['john+work@example.com', 'jo*****@example.com'],
        ['john_doe@example.com', 'jo*****@example.com'],
        ['john-doe@example.com', 'jo*****@example.com'],
        ['john%work@example.com', 'jo*****@example.com'],
        ['12345@example.com', '12*****@example.com'],
        ['john@sub.example.co.uk', 'jo*****@sub.example.co.uk']
    ])('Should mask email "%s" as "%s"', (input, expected) => {
        expect(hidePii(input)).toBe(expected);
    });

    test('Should mask multiple emails in the same string', () => {
        const input = 'Contact john@example.com or admin@system.io';

        expect(hidePii(input)).toBe('Contact jo*****@example.com or ad*****@system.io');
    });

    test('Should preserve punctuation surrounding emails', () => {
        expect(hidePii('(john@example.com),')).toBe('(jo*****@example.com),');
        expect(hidePii('<john@example.com>')).toBe('<jo*****@example.com>');
        expect(hidePii('john@example.com.')).toBe('jo*****@example.com.');
    });

    // --| Section: Credit Card Coverage
    test.each([
        '4111111111111',     // --| Visa (13 digits)
        '4111111111111111',  // --| Visa (16 digits)
        '5105105105105100',  // --| Mastercard
        '5555555555554444',  // --| Mastercard
        '378282246310005',   // --| American Express (37)
        '371449635398431',   // --| American Express (37)
        '340000000000009',   // --| American Express (34)
        '6011111111111117',  // --| Discover (6011)
        '6500000000000002'   // --| Discover (65)
    ])('Should mask supported credit card number "%s"', (card) => {
        expect(hidePii(card)).toBe('*'.repeat(card.length));
    });

    test('Should mask multiple credit card numbers in a string', () => {
        const input = 'Visa: 4111111111111111, Amex: 378282246310005';

        expect(hidePii(input)).toBe(`Visa: ${'*'.repeat(16)}, Amex: ${'*'.repeat(15)}`);
    });

    test('Should mask credit card numbers supplied as numeric primitives', () => {
        expect(hidePii(4111111111111111)).toBe('*'.repeat(16));
    });

    test('Should preserve numbers that do not match supported credit card patterns', () => {
        expect(hidePii('1234567890')).toBe('1234567890');
        expect(hidePii('9999999999999999')).toBe('9999999999999999');
        expect(hidePii('411111111111')).toBe('411111111111');
    });

    // --| Section: Secret Token Coverage
    test.each([
        ['api_key=abc123', 'api_key=**********'],
        ['api-key=abc123', 'api-key=**********'],
        ['apikey=abc123', 'apikey=**********'],
        ['API_KEY: abc123', 'API_KEY: **********'],
        ['auth_token=abc123', 'auth_token=**********'],
        ['auth-token=abc123', 'auth-token=**********'],
        ['authtoken=abc123', 'authtoken=**********'],
        ['secret: abc123', 'secret: **********'],
        ['password=abc123', 'password=**********'],
        ['PASSWORD=abc123', 'PASSWORD=**********'],
        ['pwd=abc123', 'pwd=**********'],
        ['Bearer abc123', 'Bearer **********'],
        ['bearer abc123', 'bearer **********'],
        ['BEARER abc123', 'BEARER **********'],
        ['password="abc123"', 'password="**********"'],
        ["password='abc123'", "password='**********'"],
        ['password: abc123 next', 'password: ********** next'],
        ['secret_abc123', 'secret_**********'],
        ['secret-abc123', 'secret-**********'],
        ['password\tabc123', 'password\t**********']
    ])('Should mask secret token in "%s"', (input, expected) => {
        expect(hidePii(input)).toBe(expected);
    });

    test('Should mask multiple secret tokens in the same string', () => {
        const input = 'password=abc123 secret=def456 Bearer ghi789';

        expect(hidePii(input)).toBe('password=********** secret=********** Bearer **********');
    });

    test('Should preserve token keywords without associated values', () => {
        expect(hidePii('password')).toBe('password');
        expect(hidePii('secret')).toBe('secret');
        expect(hidePii('Bearer')).toBe('Bearer');
        expect(hidePii('api_key')).toBe('api_key');
        expect(hidePii('password=')).toBe('password=');
    });

    // --| Section: Connection String Coverage
    test.each([
        ['mongodb://admin:secret@localhost:27017/db', 0],
        ['mongodb+srv://admin:secret@cluster.example.com/db', 1],
        ['postgres://admin:secret@localhost:5432/db', 0],
        ['mysql://admin:secret@localhost:3306/db', 0],
        ['redis://admin:secret@localhost:6379', 0],
        ['MONGODB://admin:secret@localhost:27017/db', 0],
        ['POSTGRES://admin:secret@localhost/db', 0]
    ])('Should mask connection string "%s"', (input, offset) => {
        expect(hidePii(input)).toBe('*'.repeat(input.length + offset));
    });

    test('Should mask connection strings embedded in larger strings', () => {
        const uri = 'mysql://admin:secret@localhost:3306/db';
        const input = `Connected to ${uri} successfully`;

        expect(hidePii(input)).toBe(`Connected to ${'*'.repeat(uri.length)} successfully`);
    });

    test('Should mask multiple connection strings in the same string', () => {
        const first = 'mysql://admin:secret@localhost/db';
        const second = 'redis://admin:secret@localhost:6379';

        expect(hidePii(`${first} ${second}`)).toBe(`${'*'.repeat(first.length)} ${'*'.repeat(second.length)}`);
    });

    test('Should preserve connection strings without credentials', () => {
        expect(hidePii('mongodb://localhost:27017/db')).toBe('mongodb://localhost:27017/db');
        expect(hidePii('redis://localhost:6379')).toBe('redis://localhost:6379');
        expect(hidePii('postgres://localhost/db')).toBe('postgres://localhost/db');
    });

    // --| Section: IPv4 Address Coverage
    test.each([
        '127.0.0.1',
        '192.168.1.1',
        '10.0.0.1',
        '172.16.0.1',
        '8.8.8.8',
        '0.0.0.0',
        '255.255.255.255',
        '250.251.254.255',
        '200.201.249.240',
        '100.101.199.150',
        '1.2.3.4',
        '99.99.99.99',
        '001.002.003.004'
    ])('Should mask IPv4 address "%s"', (input) => {
        expect(hidePii(input)).toBe('*'.repeat(input.length));
    });

    test('Should mask IPv4 addresses embedded in strings', () => {
        const ip = '192.168.1.100';

        expect(hidePii(`Request received from ${ip}`)).toBe(`Request received from ${'*'.repeat(ip.length)}`);
    });

    test('Should preserve port numbers when masking IPv4 addresses', () => {
        const ip = '127.0.0.1';

        expect(hidePii(`${ip}:8080`)).toBe(`${'*'.repeat(ip.length)}:8080`);
    });

    test('Should mask multiple IPv4 addresses in the same string', () => {
        const first = '192.168.1.1';
        const second = '10.0.0.1';

        expect(hidePii(`${first} -> ${second}`)).toBe(`${'*'.repeat(first.length)} -> ${'*'.repeat(second.length)}`);
    });

    test.each([
        '256.256.256.256',
        '999.999.999.999',
        '192.168.1',
        '192.168',
        '1234.5678.9012.3456',
        '::1',
        '2001:db8::1'
    ])('Should preserve unsupported or invalid IP address "%s"', (input) => {
        expect(hidePii(input)).toBe(input);
    });

    // --| Section: Complete Sensitive Key Coverage
    test.each([
        'password',
        'pass',
        'pwd',
        'token',
        'auth',
        'apiKey',
        'api_key',
        'api-key',
        'secret',
        'credentials',
        'bearer',
        'session',
        'accessToken',
        'access_token',
        'access-token',
        'refreshToken',
        'refresh_token',
        'refresh-token',
        'privateKey',
        'private_key',
        'private-key',
        'key',
        'PASSWORD',
        'AUTH_TOKEN',
        'SESSION_ID',
        'PRIVATE_KEY',
        'REFRESH_TOKEN'
    ])('Should redact sensitive key "%s"', (key) => {
        expect(hidePii({ [key]: 'sensitive-value' })).toEqual({
            [key]: '[REDACTED]'
        });
    });

    test('Should preserve non-sensitive keys', () => {
        const input = {
            username: 'john',
            firstName: 'John',
            lastName: 'Smith',
            email: 'john@example.com',
            city: 'London',
            country: 'UK',
            description: 'A normal string'
        };

        expect(hidePii(input)).toEqual({
            username: 'john',
            firstName: 'John',
            lastName: 'Smith',
            email: 'jo*****@example.com',
            city: 'London',
            country: 'UK',
            description: 'A normal string'
        });
    });

    test('Should redact sensitive keys regardless of their value type', () => {
        const input = {
            password: null,
            token: undefined,
            secret: false,
            apiKey: 12345,
            credentials: {
                username: 'admin',
                value: 'secret'
            },
            session: ['abc', 'def'],
            privateKey: ''
        };

        expect(hidePii(input)).toEqual({
            password: '[REDACTED]',
            token: '[REDACTED]',
            secret: '[REDACTED]',
            apiKey: '[REDACTED]',
            credentials: '[REDACTED]',
            session: '[REDACTED]',
            privateKey: '[REDACTED]'
        });
    });

    // --| Section: Recursive Edge Cases
    test('Should preserve nested empty objects and arrays', () => {
        const input = {
            emptyObject: {},
            emptyArray: [],
            nested: [{}, [], { values: [] }]
        };

        expect(hidePii(input)).toEqual(input);
    });

    test('Should process deeply nested arrays', () => {
        const input = [
            [
                [
                    {
                        password: 'secret',
                        email: 'john@example.com'
                    }
                ]
            ]
        ];

        expect(hidePii(input)).toEqual([
            [
                [
                    {
                        password: '[REDACTED]',
                        email: 'jo*****@example.com'
                    }
                ]
            ]
        ]);
    });

    test('Should return new object and array references', () => {
        const input = {
            nested: { email: 'john@example.com' },
            values: ['john@example.com']
        };
        const result = hidePii(input);

        expect(result).not.toBe(input);
        expect(result.nested).not.toBe(input.nested);
        expect(result.values).not.toBe(input.values);
    });

    test('Should not mutate nested arrays or objects', () => {
        const input = {
            values: [
                { password: 'secret' },
                'john@example.com',
                ['192.168.1.1']
            ]
        };
        const copy = JSON.parse(JSON.stringify(input));

        hidePii(input, { placeholder: '🔒', maskChar: '#' });

        expect(input).toEqual(copy);
    });

    test('Should handle objects with a null prototype', () => {
        const input = Object.create(null);

        input.password = 'secret';
        input.email = 'john@example.com';

        expect(hidePii(input)).toEqual({
            password: '[REDACTED]',
            email: 'jo*****@example.com'
        });
    });

    test('Should ignore inherited and non-enumerable properties', () => {
        const input = Object.create({ inherited: 'value' });

        input.email = 'john@example.com';

        Object.defineProperty(input, 'hidden', {
            value: 'secret',
            enumerable: false
        });

        expect(hidePii(input)).toEqual({
            email: 'jo*****@example.com'
        });
    });

    test('Should ignore symbol-keyed properties', () => {
        const input = {
            [Symbol('password')]: 'secret',
            email: 'john@example.com'
        };

        expect(hidePii(input)).toEqual({
            email: 'jo*****@example.com'
        });
    });

    test('Should handle objects without enumerable properties', () => {
        expect(hidePii(new Date())).toEqual({});
        expect(hidePii(new Map())).toEqual({});
        expect(hidePii(new Set())).toEqual({});
        expect(hidePii(/example/)).toEqual({});
    });

    test('Should handle sparse arrays', () => {
        const input = [];

        input[2] = 'john@example.com';

        const result = hidePii(input);

        expect(Array.isArray(result)).toBe(true);
        expect(result.length).toBe(3);
        expect(0 in result).toBe(false);
        expect(1 in result).toBe(false);
        expect(result[2]).toBe('jo*****@example.com');
    });

    // --| Section: Combined PII Patterns
    test('Should mask all supported PII patterns in a single string', () => {
        const email = 'john@example.com';
        const card = '4111111111111111';
        const ip = '192.168.1.1';
        const uri = 'mysql://admin:secret@localhost/db';

        const input = `Email: ${email} Card: ${card} IP: ${ip} DB: ${uri} Bearer abc123`;

        const expected = `Email: jo*****@example.com Card: ${'*'.repeat(card.length)} IP: ${'*'.repeat(ip.length)} DB: ${'*'.repeat(uri.length)} Bearer **********`;

        expect(hidePii(input)).toBe(expected);
    });

    test('Should mask all supported PII patterns inside nested objects', () => {
        const input = {
            username: 'john',
            password: 'secret',
            details: {
                email: 'john@example.com',
                card: '4111111111111111',
                ip: '192.168.1.1',
                connection: 'redis://admin:secret@localhost:6379',
                message: 'Bearer abc123'
            }
        };

        expect(hidePii(input)).toEqual({
            username: 'john',
            password: '[REDACTED]',
            details: {
                email: 'jo*****@example.com',
                card: '*'.repeat(16),
                ip: '*'.repeat('192.168.1.1'.length),
                connection: '*'.repeat('redis://admin:secret@localhost:6379'.length),
                message: 'Bearer **********'
            }
        });
    });

    // --| Section: Repeated Execution
    test('Should consistently mask patterns across repeated calls', () => {
        for (let index = 0; index < 10; index++) {
            expect(hidePii('john@example.com')).toBe('jo*****@example.com');
            expect(hidePii('4111111111111111')).toBe('*'.repeat(16));
            expect(hidePii('192.168.1.1')).toBe('*'.repeat(11));
            expect(hidePii('Bearer abc123')).toBe('Bearer **********');
            expect(hidePii({ password: 'secret' })).toEqual({
                password: '[REDACTED]'
            });
        }
    });

    test('Should produce idempotent results for already masked values', () => {
        const input = {
            password: 'secret',
            email: 'john@example.com',
            card: '4111111111111111',
            ip: '192.168.1.1',
            message: 'Bearer abc123'
        };
        const result = hidePii(input);

        expect(hidePii(result)).toEqual(result);
    });

    // --| Section: Internal Defensive Branch Coverage
    test('Should handle null returned by internal string conversion', () => {
        const input = () => {};

        input.toString = () => ({
            toString: () => null
        });

        expect(hidePii(input)).toBe('');
    });

    test('Should handle undefined returned by internal string conversion', () => {
        const input = () => {};

        input.toString = () => ({
            toString: () => undefined
        });

        expect(hidePii(input)).toBe('');
    });

    // --| Section: Internal Default Parameter Coverage
    test('Should handle missing input in maskString', () => {
        const fs = require('node:fs');
        const { createInstrumenter } = require('istanbul-lib-instrument');
        const filename = require.resolve('../index.js');
        const source = fs.readFileSync(filename, 'utf8');
        const instrumenter = createInstrumenter();

        // --| Instrument the unchanged source before exposing the private function.
        const instrumented = instrumenter.instrumentSync(source, filename);
        const internalModule = { exports: {} };
        const existingCoverage = global.__coverage__?.[filename];

        // --| Prevent replacing existing counters with incompatible instrumentation.
        if (existingCoverage) {
            expect(instrumented).toContain(existingCoverage.hash);
        }

        new Function('module', 'exports', `${instrumented}\nmodule.exports.maskString = maskString;`)(
            internalModule,
            internalModule.exports
        );

        expect(internalModule.exports.maskString()).toBe('');
    });
});
