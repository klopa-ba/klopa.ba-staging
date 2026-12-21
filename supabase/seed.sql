-- Invented test data: 5 shops. Never put real people or real shops here.
insert into cities (id, name, position) values
  ('tuzla', 'Tuzla', 1), ('sarajevo', 'Sarajevo', 2), ('mostar', 'Mostar', 3), ('banjaluka', 'Banja Luka', 4), ('zenica', 'Zenica', 5);

insert into business_types (id, name_bs, name_en, position) values
  ('restaurant', 'Restoran', 'Restaurant', 1), ('pizzeria', 'Pizzerija', 'Pizzeria', 2), ('cevapi_shop', 'Ćevabdžinica', 'Cevapi Shop', 3),
  ('traditional_cookhouse', 'Aščinica', 'Traditional Cookhouse', 4), ('cafe', 'Kafić', 'Café', 5), ('bistro', 'Bistro', 'Bistro', 6);

-- The first business owns two shops, to test one owner with several shops.
insert into businesses (id, name) values
  ('00000000-0000-4000-8000-000000000001', 'Test Roma d.o.o.'), ('00000000-0000-4000-8000-000000000002', 'Test Soni Han d.o.o.'),
  ('00000000-0000-4000-8000-000000000003', 'Test Kod Nane d.o.o.'), ('00000000-0000-4000-8000-000000000004', 'Test Park d.o.o.');

insert into branches (id, business_id, city_id, slug, name, description_bs, description_en, address, phone, logo_text, color, status, listed) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'tuzla', 'pizzeria-roma', 'Pizzeria Roma',
   'Pizza iz peći na bukovo drvo i paste kakve se prave kod kuće.', 'Pizza from a beech-wood oven and pasta made like at home.', 'Turalibegova 14', '035 555 101', 'R', '#b8391f', 'active', true),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'tuzla', 'kafe-panonika', 'Kafe Panonika',
   'Kafa iz lokalne pržionice, doručak cijeli dan i kolači iz naše kuhinje.', 'Locally roasted coffee, all-day breakfast and cakes from our kitchen.', 'Šetalište uz jezera 8', '035 555 103', 'KP', '#1f6673', 'active', true),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000002', 'tuzla', 'soni-han', 'Ćevabdžinica Soni Han',
   'Ćevapi s roštilja na ćumur i somun koji stiže još topao.', 'Ćevapi from a charcoal grill and flatbread that arrives still warm.', 'Kazandžijska 3', '035 555 102', 'SH', '#5b2c1d', 'active', true),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000003', 'sarajevo', 'kod-nane', 'Aščinica Kod Nane',
   'Domaća kuhinja po receptima iz stare bilježnice, svaki dan svježe.', 'Home cooking from an old family notebook, fresh every day.', 'Mali Ćurčiluk 9', '033 555 201', 'KN', '#35603d', 'active', true),
  -- Opens only by its link, so it is not on the home page.
  ('00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000004', 'tuzla', 'bistro-park', 'Bistro Park',
   'Lagana jela i doručak uz park.', 'Light dishes and breakfast by the park.', 'Uz park 2', '035 555 105', 'BP', '#4a6b2a', 'active', false);

insert into branch_types (branch_id, type_id) values
  ('00000000-0000-4000-8000-000000000101', 'pizzeria'), ('00000000-0000-4000-8000-000000000101', 'restaurant'),
  ('00000000-0000-4000-8000-000000000102', 'cafe'), ('00000000-0000-4000-8000-000000000103', 'cevapi_shop'),
  ('00000000-0000-4000-8000-000000000104', 'traditional_cookhouse'), ('00000000-0000-4000-8000-000000000105', 'bistro');

insert into branch_services (branch_id, service) values
  ('00000000-0000-4000-8000-000000000101', 'menu'), ('00000000-0000-4000-8000-000000000101', 'reservations'), ('00000000-0000-4000-8000-000000000101', 'tables'),
  ('00000000-0000-4000-8000-000000000101', 'pickup'), ('00000000-0000-4000-8000-000000000101', 'delivery'),
  ('00000000-0000-4000-8000-000000000102', 'menu'), ('00000000-0000-4000-8000-000000000102', 'tables'),
  ('00000000-0000-4000-8000-000000000103', 'menu'), ('00000000-0000-4000-8000-000000000103', 'pickup'), ('00000000-0000-4000-8000-000000000103', 'delivery'),
  ('00000000-0000-4000-8000-000000000104', 'menu'), ('00000000-0000-4000-8000-000000000104', 'reservations'),
  ('00000000-0000-4000-8000-000000000105', 'menu'), ('00000000-0000-4000-8000-000000000105', 'reservations');
