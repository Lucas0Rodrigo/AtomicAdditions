package com.lucas.atomicadditions.compat.patchouli;

import com.lucas.atomicadditions.compat.patchouli.ManualRecipeData.Layout;
import com.lucas.atomicadditions.compat.patchouli.ManualRecipeData.Slot;
import com.lucas.atomicadditions.compat.patchouli.ManualRecipeData.Snapshot;
import com.lucas.atomicadditions.recipes.AtomicActivatedCrystalRecipe;
import com.lucas.atomicadditions.recipes.AtomicRecipeSerializers;
import com.lucas.atomicadditions.recipes.AtomicRecipes;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import mekanism.api.chemical.ChemicalStack;
import mekanism.api.MekanismAPI;
import mekanism.api.recipes.PressurizedReactionRecipe;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.OnDatapackSyncEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

public final class ManualRecipeNetwork {
    private static volatile Map<String, List<Layout>> clientRecipes = Map.of();
    private ManualRecipeNetwork() {}
    public static List<Layout> layouts(String key) { return clientRecipes.getOrDefault(key, List.of()); }
    public static void clearClient() { clientRecipes = Map.of(); }

    public record RecipePayload(Snapshot snapshot) implements CustomPacketPayload {
        public static final Type<RecipePayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath("atomicadditions", "manual_recipes"));
        public static final StreamCodec<RegistryFriendlyByteBuf, RecipePayload> CODEC = new StreamCodec<>() {
            public RecipePayload decode(RegistryFriendlyByteBuf buf) { return new RecipePayload(Snapshot.decode(buf)); }
            public void encode(RegistryFriendlyByteBuf buf, RecipePayload payload) { payload.snapshot.encode(buf); }
        };
        public Type<RecipePayload> type() { return TYPE; }
    }
    private static void add(Map<String, List<Layout>> map, String key, Layout layout) {
        if (key.length() > 256 || layout.inputs().isEmpty() || layout.outputs().isEmpty()) return;
        if (!map.containsKey(key) && map.size() >= ManualRecipeData.MAX_KEYS) return;
        List<Layout> list = map.computeIfAbsent(key, unused -> new ArrayList<>());
        if (list.size() < ManualRecipeData.MAX_LAYOUTS) list.add(layout);
    }
    private static Snapshot collect(net.minecraft.world.item.crafting.RecipeManager manager) {
        Map<String, List<Layout>> data = new LinkedHashMap<>();
        for (var holder : manager.getRecipes()) {
            if (holder.value() instanceof PressurizedReactionRecipe prc
                    && holder.id().getNamespace().equals("atomicadditions")) {
                List<ItemStack> items = new ArrayList<>();
                List<ChemicalStack> chemicals = new ArrayList<>();
                for (var output : prc.getOutputDefinition()) {
                    if (!output.item().isEmpty()) items.add(output.item());
                    if (!output.chemical().isEmpty()) chemicals.add(output.chemical());
                }
                add(data, "prc/" + holder.id(), new Layout(List.of(
                        Slot.items(prc.getInputSolid().getRepresentations()),
                        Slot.fluids(prc.getInputFluid().getRepresentations()),
                        Slot.gases(prc.getInputChemical().getRepresentations())),
                        List.of(Slot.items(items), Slot.gases(chemicals))));
            }
        }
        for (var recipe : AtomicRecipes.AMR_RECIPES.getRecipes()) {
            add(data, "amr/" + MekanismAPI.CHEMICAL_REGISTRY.getKey(recipe.getOutput()), new Layout(List.of(
                    Slot.gases(List.of(new ChemicalStack(recipe.getInput1(), recipe.getInput1Amount()))),
                    Slot.gases(List.of(new ChemicalStack(recipe.getInput2(), recipe.getInput2Amount())))),
                    List.of(Slot.gases(List.of(new ChemicalStack(recipe.getOutput(), recipe.getOutputAmount()))))));
        }
        for (var holder : AtomicActivatedCrystalRecipe.getGeneratedRecipes()) {
            var recipe = holder.value();
            if (recipe.getOperation() != AtomicRecipeSerializers.Operation.ACTIVATE) continue;
            add(data, "activation", new Layout(List.of(
                    Slot.items(recipe.getItemInput().getRepresentations()),
                    Slot.gases(recipe.getChemicalInput().getRepresentations())),
                    List.of(Slot.items(recipe.getOutputDefinition()))));
        }
        return new Snapshot(data);
    }
    @EventBusSubscriber(modid = "atomicadditions")
    public static final class ServerEvents {
        @SubscribeEvent(priority = EventPriority.LOWEST)
        public static void onDatapackSync(OnDatapackSyncEvent event) {
            Snapshot snapshot = collect(event.getPlayerList().getServer().getRecipeManager());
            event.getRelevantPlayers().forEach(player -> PacketDistributor.sendToPlayer(player, new RecipePayload(snapshot)));
        }
    }
    @EventBusSubscriber(modid = "atomicadditions", bus = EventBusSubscriber.Bus.MOD)
    public static final class ModEvents {
        @SubscribeEvent
        public static void register(RegisterPayloadHandlersEvent event) {
            event.registrar("1").playToClient(RecipePayload.TYPE, RecipePayload.CODEC,
                    (payload, context) -> clientRecipes = payload.snapshot.recipes());
        }
    }
}
