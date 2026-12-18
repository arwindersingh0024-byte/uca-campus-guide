const id = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
const bearer = [{ bearerAuth: [] }];
const json = (ref) => ({ content: { 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } } });
const list = (ref) => ({ content: { 'application/json': { schema: { type: 'array', items: { $ref: `#/components/schemas/${ref}` } } } } });

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'UCA Campus Guide API',
    version: '1.0.0',
    description: 'REST API for the UCA Campus Guide mobile app (FSC4002 group project). Admin routes need a Bearer token from /api/auth/login.',
  },
  servers: [{ url: '/' }],
  tags: [{ name: 'Locations' }, { name: 'Events' }, { name: 'Categories' }, { name: 'Auth' }, { name: 'Users' }, { name: 'Admin' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Location: {
        type: 'object',
        properties: {
          _id: { type: 'string' }, name: { type: 'string', example: 'Library & Learning Zone' },
          campus: { type: 'string', example: 'farnham' }, category: { type: 'string', example: 'library' },
          shortDescription: { type: 'string' }, description: { type: 'string' },
          coordinates: { type: 'object', properties: { lat: { type: 'number', example: 51.2138 }, lng: { type: 'number', example: -0.8006 } } },
          floors: { type: 'integer' }, openingHours: { type: 'string' },
          facilities: { type: 'array', items: { type: 'string' } }, photos: { type: 'array', items: { type: 'string' } },
          accessible: { type: 'boolean' },
        },
      },
      Event: {
        type: 'object',
        properties: {
          _id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' },
          date: { type: 'string', format: 'date-time' }, time: { type: 'string', example: '14:00' },
          location: { type: 'string', description: 'Location id' }, campus: { type: 'string' },
        },
      },
      Category: { type: 'object', properties: { key: { type: 'string' }, name: { type: 'string' }, icon: { type: 'string' }, colour: { type: 'string' } } },
      Credentials: { type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } } },
      Register: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' }, password: { type: 'string' } } },
      AuthResponse: { type: 'object', properties: { token: { type: 'string' }, user: { type: 'object' } } },
    },
  },
  paths: {
    '/api/health': { get: { tags: ['Admin'], summary: 'Health check', responses: { 200: { description: 'OK' } } } },
    '/api/locations': {
      get: {
        tags: ['Locations'], summary: 'List locations',
        parameters: [{ name: 'campus', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string' } }],
        responses: { 200: { description: 'Locations', ...list('Location') } },
      },
      post: { tags: ['Locations'], summary: 'Create location (admin)', security: bearer, requestBody: json('Location'), responses: { 201: { description: 'Created', ...json('Location') } } },
    },
    '/api/locations/search': {
      get: { tags: ['Locations'], summary: 'Search locations', parameters: [{ name: 'q', in: 'query', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Results', ...list('Location') } } },
    },
    '/api/locations/{id}': {
      get: { tags: ['Locations'], summary: 'Get one location', parameters: [id], responses: { 200: { description: 'Location', ...json('Location') }, 404: { description: 'Not found' } } },
      put: { tags: ['Locations'], summary: 'Update location (admin)', security: bearer, parameters: [id], requestBody: json('Location'), responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Locations'], summary: 'Delete location (admin)', security: bearer, parameters: [id], responses: { 200: { description: 'Deleted' } } },
    },
    '/api/locations/{id}/photos': {
      post: {
        tags: ['Locations'], summary: 'Upload photos (admin)', security: bearer, parameters: [id],
        requestBody: { content: { 'multipart/form-data': { schema: { type: 'object', properties: { photos: { type: 'array', items: { type: 'string', format: 'binary' } } } } } } },
        responses: { 200: { description: 'Location with new photos' } },
      },
    },
    '/api/events': {
      get: { tags: ['Events'], summary: 'List events', parameters: [{ name: 'upcoming', in: 'query', schema: { type: 'boolean' } }], responses: { 200: { description: 'Events', ...list('Event') } } },
      post: { tags: ['Events'], summary: 'Create event (admin)', security: bearer, requestBody: json('Event'), responses: { 201: { description: 'Created' } } },
    },
    '/api/events/{id}': {
      get: { tags: ['Events'], summary: 'Get one event', parameters: [id], responses: { 200: { description: 'Event' } } },
      put: { tags: ['Events'], summary: 'Update event (admin)', security: bearer, parameters: [id], requestBody: json('Event'), responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Events'], summary: 'Delete event (admin)', security: bearer, parameters: [id], responses: { 200: { description: 'Deleted' } } },
    },
    '/api/categories': { get: { tags: ['Categories'], summary: 'List map categories', responses: { 200: { description: 'Categories', ...list('Category') } } } },
    '/api/auth/register': { post: { tags: ['Auth'], summary: 'Student sign up', requestBody: json('Register'), responses: { 201: { description: 'Registered', ...json('AuthResponse') } } } },
    '/api/auth/login': { post: { tags: ['Auth'], summary: 'Log in', requestBody: json('Credentials'), responses: { 200: { description: 'Token', ...json('AuthResponse') }, 401: { description: 'Wrong email or password' } } } },
    '/api/auth/me': { get: { tags: ['Auth'], summary: 'Current user', security: bearer, responses: { 200: { description: 'User' } } } },
    '/api/users/me/favourites': {
      get: { tags: ['Users'], summary: 'My favourite locations', security: bearer, responses: { 200: { description: 'Locations', ...list('Location') } } },
      post: {
        tags: ['Users'], summary: 'Toggle a favourite', security: bearer,
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { locationId: { type: 'string' } } } } } },
        responses: { 200: { description: 'Updated favourites' } },
      },
    },
    '/api/stats': { get: { tags: ['Admin'], summary: 'Dashboard counts (admin)', security: bearer, responses: { 200: { description: 'Counts' } } } },
  },
};
