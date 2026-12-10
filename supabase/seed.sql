-- Sample data for local development (runs on `supabase db reset`)

insert into public.categories (id, name, slug, kind, sort_order) values
  ('11111111-0000-0000-0000-000000000001', 'สุนัข',        'dogs',       'pet',    1),
  ('11111111-0000-0000-0000-000000000002', 'แมว',          'cats',       'pet',    2),
  ('11111111-0000-0000-0000-000000000003', 'อาหารสัตว์',    'food',       'supply', 3),
  ('11111111-0000-0000-0000-000000000004', 'ของเล่น',       'toys',       'supply', 4),
  ('11111111-0000-0000-0000-000000000005', 'กรงและที่นอน',  'cages-beds', 'supply', 5);

insert into public.products (id, shop_id, category_id, kind, name, slug, description, price_satang, compare_at_satang, stock) values
  ('22222222-0000-0000-0000-000000000001', '33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'pet',
   'ลูกสุนัขพันธุ์ชิบะ อินุ', 'shiba-inu-puppy',
   'เพศผู้ อายุ 3 เดือน ฉีดวัคซีนครบตามวัย มีใบเพ็ดดีกรี', 3500000, null, 1),
  ('22222222-0000-0000-0000-000000000002', '33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000002', 'pet',
   'ลูกแมวสก็อตติช โฟลด์', 'scottish-fold-kitten',
   'เพศเมีย อายุ 2 เดือน ขี้อ้อน เลี้ยงในบ้าน', 2200000, null, 1),
  ('22222222-0000-0000-0000-000000000003', '33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000003', 'supply',
   'อาหารเม็ดสุนัขโต รสไก่ 3 กก.', 'dog-food-chicken-3kg',
   'สูตรโปรตีนสูง เหมาะกับสุนัขโตทุกสายพันธุ์', 69000, 79000, 50),
  ('22222222-0000-0000-0000-000000000004', '33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000003', 'supply',
   'อาหารเปียกแมว ทูน่า (12 ซอง)', 'cat-wet-food-tuna-12',
   'ซองละ 70 กรัม ไม่ใส่สีและวัตถุกันเสีย', 32000, null, 120),
  ('22222222-0000-0000-0000-000000000005', '33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000004', 'supply',
   'ไม้ตกแมวขนนก', 'cat-feather-wand',
   'ด้ามยืดหดได้ เปลี่ยนหัวขนนกได้', 15900, null, 80),
  ('22222222-0000-0000-0000-000000000006', '33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000005', 'supply',
   'ที่นอนสัตว์เลี้ยงทรงโดนัท ไซซ์ M', 'donut-bed-m',
   'ผ้านุ่ม ซักเครื่องได้ เส้นผ่านศูนย์กลาง 60 ซม.', 59000, 89000, 25);

insert into public.pet_details (product_id, species, breed, sex, birth_date, vaccinated, has_pedigree) values
  ('22222222-0000-0000-0000-000000000001', 'dog', 'Shiba Inu',       'male',   current_date - interval '90 days', true, true),
  ('22222222-0000-0000-0000-000000000002', 'cat', 'Scottish Fold',   'female', current_date - interval '60 days', true, false);

-- Sample deposits to reserve a pet (edit to your real policy)
update public.products set deposit_satang = 500000 where id = '22222222-0000-0000-0000-000000000001';
update public.products set deposit_satang = 300000 where id = '22222222-0000-0000-0000-000000000002';

-- Sample flat shipping fee for supplies (edit to your real rate)
update public.store_settings set shipping_fee_satang = 5000;
update public.shops set shipping_fee_satang = 5000 where slug = 'petshop';
