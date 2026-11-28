-- =====================================================================
-- Initial changelog, reconstructed from the five released JAR files
-- (metadata, build timestamps and file-by-file differences).
-- Edit or replace any entry from the admin panel afterwards.
-- Safe to re-run: existing slugs are left untouched.
-- =====================================================================

insert into public.changelog_posts
  (slug, title, excerpt, content, category, mod_version, minecraft_version, mod_loader,
   cover_image, cover_caption, technical_note, structured_changes, publication_status, published_at)
values

-- ---------------------------------------------------------------- 1.1.0
('v1-1-0',
 'Atomic Additions 1.1.0 — Advancements and the Atomic Manual',
 'A guided path through the AMR: 14 advancements, an in-game manual and a clearer introduction to every gas and fusion step.',
 $aa$<p>Version 1.1.0 is about learning the machine. Until now the AMR asked players to find the whole chain on their own. This release adds a trail of advancements and an in-game manual that explain each stage as you reach it.</p>
<h3>The path the manual teaches</h3>
<ol>
<li>Build the AMR: a hollow 7x7x7 cube made of AMR Casing and AMR Ports. The inside stays empty, except for Mekanism Supercharged Coils, and every coil must sit directly behind a Port.</li>
<li>Make Niobium and Germanium gas in the Pressurized Reaction Chamber, from iron ingots, water, and chlorine or oxygen.</li>
<li>Fuse them into Tantalum inside the AMR.</li>
<li>Use Tantalum in the Chemical Injection Chamber to turn 5 crystals into 8 Activated Crystals.</li>
<li>Process the Activated Crystals with hydrogen chloride for one shard each, or fuse Rhenium for two shards each. Counting the activation step, that is 3.2 times the normal amount.</li>
</ol>
<h3>Fusion recipes at a glance</h3>
<pre><code>Tantalum   1,000 mB Niobium   + 1,000 mB Germanium  =  1,000 mB   200 ticks   500,000 FE/t
Rhenium    2,000 mB Palladium + 2,000 mB Copper     =  1,000 mB   400 ticks   500,000 FE/t</code></pre>
<p>Each AMR tank holds up to 8,000 mB and the machine stores up to 80,000,000 FE. Sneak and right-click a Port to switch it between Input and Output.</p>$aa$,
 'release', '1.1.0', '1.21.1, 1.20.1', 'NeoForge, Forge',
 'media/amr-fusion.webp', 'Fusion inside the AMR',
 'Requires Mekanism 10.4.16+ and Forge 47+ on Minecraft 1.20.1, or Mekanism 10.7+ and NeoForge 21.1.194+ on Minecraft 1.21.1. Patchouli is optional. Back up your world before updating.',
 $aa$[
  {"id":"s1","type":"added","items":[
    "14 advancements that follow the whole progression, from your first AMR Casing to the Great Multiplication.",
    "The Atomic Manual, an in-game guide to the basics, the atomic gases and Activated Crystals. The Welcome advancement grants it, and you can craft it from a book and an AMR Casing.",
    "A dedicated advancement tab with its own background and icons.",
    "The mod logo now shows in the mod list."]},
  {"id":"s2","type":"changed","items":[
    "Advancement progress is detected from the AMR itself, so forming and running the machine counts for players nearby."]},
  {"id":"s3","type":"known_issues","items":[
    "The Atomic Manual needs Patchouli. Without it, the manual recipe and the Welcome reward are disabled."]}
 ]$aa$::jsonb,
 'published', '2026-11-23T12:00:00Z'),

-- ----------------------------------------------- 1.0.0 NeoForge 1.21.1
('v1-0-0-neoforge-1-21-1',
 'Atomic Additions 1.0.0 — Now on NeoForge 1.21.1',
 'The first Atomic Additions build for Minecraft 1.21.1 and NeoForge, with the same content as the Forge 1.0.0 release.',
 $aa$<p>Atomic Additions now runs on Minecraft 1.21.1 with NeoForge. The content matches the Forge 1.0.0 release; what changed is the plumbing underneath, so the mod follows Mekanism 10.7 and the 1.21 data format.</p>$aa$,
 'compatibility', '1.0.0', '1.21.1', 'NeoForge',
 null, null,
 'Requires NeoForge 21.1.194+ and Mekanism 10.7+.',
 $aa$[
  {"id":"s1","type":"added","items":[
    "NeoForge 1.21.1 build with the full 1.0.0 content: the AMR, six atomic gases, Activated Crystals and JEI support."]},
  {"id":"s2","type":"changed","items":[
    "Atomic gases are registered with Mekanism's 1.21 chemical system and tagged as gaseous, so Mekanism tanks and pipes accept them.",
    "Recipes use the 1.21 data layout."]}
 ]$aa$::jsonb,
 'published', '2026-10-15T12:00:00Z'),

-- ----------------------------------------------------- 1.0.1 Forge 1.20.1
('v1-0-1',
 'Atomic Additions 1.0.1 — Activated Crystal recipe fixes',
 'A small maintenance build for Forge 1.20.1 that changes how Activated Crystal recipes are created and cleaned up.',
 $aa$<p>A short maintenance update for Forge 1.20.1. It touches only Activated Crystal recipes and the JEI integration, so existing worlds are not affected.</p>$aa$,
 'maintenance', '1.0.1', '1.20.1', 'Forge',
 null, null, null,
 $aa$[
  {"id":"s1","type":"fixed","items":[
    "Activated Crystal recipes are now generated and tracked by the mod instead of shipping as static data files, so generated recipes are removed correctly when recipes reload."]},
  {"id":"s2","type":"changed","items":[
    "Updated the JEI integration to manage its recipe categories at runtime."]}
 ]$aa$::jsonb,
 'published', '2026-09-30T12:00:00Z'),

-- ----------------------------------------------------- 1.0.0 Forge 1.20.1
('v1-0-0',
 'Atomic Additions 1.0.0 — The first fusion',
 'The first release: a multiblock reactor that fuses atomic gases, and a new way to multiply the shards from Mekanism''s ore processing.',
 $aa$<p>Atomic Additions is an expansion for Mekanism focused on atomic transmutation and advanced ore processing. Version 1.0.0 introduces its centerpiece, the Atomic Material Reprocessor, a multiblock that fuses two atomic gases into a third.</p>
<p>The goal is to produce Tantalum and Rhenium, then use them to multiply what you get from your crystals.</p>$aa$,
 'release', '1.0.0', '1.20.1', 'Forge',
 null, null,
 'Requires Forge 47+ and Mekanism 10.4.16+ on Minecraft 1.20.1.',
 $aa$[
  {"id":"s1","type":"added","items":[
    "Atomic Material Reprocessor (AMR), a multiblock built from AMR Casing and AMR Ports, with its own interface and operating sound.",
    "Six atomic gases: Niobium, Germanium, Tantalum, Palladium, Copper and Rhenium.",
    "Pressurized Reaction Chamber recipes for Niobium, Germanium, Copper and Palladium gas.",
    "AMR fusion recipes that turn Niobium and Germanium into Tantalum, and Palladium and Copper into Rhenium.",
    "Activated Crystals, made with Tantalum, for getting extra shards out of ore processing.",
    "JEI support for AMR and Activated Crystal recipes.",
    "English and Brazilian Portuguese translations."]}
 ]$aa$::jsonb,
 'published', '2026-09-20T12:00:00Z')

on conflict (slug) do nothing;
