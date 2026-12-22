-- Goofy Goobers: starter categories and objectives. Safe to re-run.

insert into public.categories (slug, name, emoji, sort_order) values
  ('social', 'Social', '🙌', 1),
  ('kindness', 'Kindness', '💛', 2),
  ('silly', 'Silly', '🤪', 3),
  ('adventure', 'Adventure', '🧭', 4),
  ('fitness', 'Fitness', '💪', 5),
  ('creative', 'Creative', '🎨', 6)
on conflict (slug) do nothing;

insert into public.objectives (id, title, description, category, base_points, created_by) values
  ('00000000-0000-4000-8000-000000000001', 'Get 10 high fives', 'Collect ten high fives from ten different people.', 'social', 20, null),
  ('00000000-0000-4000-8000-000000000002', 'Learn a stranger''s favorite song', 'Ask someone new for their favorite song and listen to it together.', 'social', 15, null),
  ('00000000-0000-4000-8000-000000000003', 'Start a group cheer', 'Get at least five people to cheer the same thing at once.', 'social', 25, null),
  ('00000000-0000-4000-8000-000000000004', 'Hold the door for 5 people', 'Be the door hero five times in a row.', 'kindness', 10, null),
  ('00000000-0000-4000-8000-000000000005', 'Compliment 3 people', 'Give three genuine compliments to three different people.', 'kindness', 10, null),
  ('00000000-0000-4000-8000-000000000006', 'Pick up 20 pieces of litter', 'Leave a place cleaner than you found it.', 'kindness', 20, null),
  ('00000000-0000-4000-8000-000000000007', 'Buy a coffee for the next person', 'Pay it forward in line.', 'kindness', 25, null),
  ('00000000-0000-4000-8000-000000000008', 'Talk like a pirate for an hour', 'Arr. Every sentence, for sixty minutes.', 'silly', 15, null),
  ('00000000-0000-4000-8000-000000000009', 'Do a dramatic slow-mo walk', 'Cross a whole room in slow motion with sound effects.', 'silly', 10, null),
  ('00000000-0000-4000-8000-00000000000a', 'Wear socks on your hands', 'Keep them on for a full meal.', 'silly', 15, null),
  ('00000000-0000-4000-8000-00000000000b', 'Narrate someone''s life', 'Be a nature-documentary narrator for a friend for 5 minutes.', 'silly', 20, null),
  ('00000000-0000-4000-8000-00000000000c', 'Visit a place you''ve never been', 'A new park, cafe, street, anything.', 'adventure', 20, null),
  ('00000000-0000-4000-8000-00000000000d', 'Watch a sunrise', 'Be outside and awake for the whole thing.', 'adventure', 25, null),
  ('00000000-0000-4000-8000-00000000000e', 'Try a food you''ve never had', 'Bonus goofiness if you review it out loud.', 'adventure', 15, null),
  ('00000000-0000-4000-8000-00000000000f', 'Do 50 jumping jacks in public', 'Count out loud.', 'fitness', 15, null),
  ('00000000-0000-4000-8000-000000000010', 'Race someone up the stairs', 'Winner gets bragging rights.', 'fitness', 10, null),
  ('00000000-0000-4000-8000-000000000011', 'Walk 10,000 steps', 'Show your step counter to whoever scans you.', 'fitness', 20, null),
  ('00000000-0000-4000-8000-000000000012', 'Draw a portrait of a stranger', 'Ask first. Give them the drawing.', 'creative', 25, null),
  ('00000000-0000-4000-8000-000000000013', 'Write a haiku about lunch', 'Five, seven, five. Read it aloud.', 'creative', 10, null),
  ('00000000-0000-4000-8000-000000000014', 'Build a tiny sculpture', 'Use only things in your pockets or on the table.', 'creative', 15, null)
on conflict (id) do nothing;
