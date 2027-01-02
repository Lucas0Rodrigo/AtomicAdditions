package com.lucas.atomicadditions.compat.patchouli;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import mekanism.api.chemical.ChemicalStack;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.world.item.ItemStack;
import net.neoforged.neoforge.fluids.FluidStack;

/** Recipe display data sent by the server. */
public final class ManualRecipeData {
    static final int MAX_KEYS = 256, MAX_LAYOUTS = 128, MAX_ALTERNATIVES = 64;
    private ManualRecipeData() {}

    public record Slot(List<ItemStack> items, List<FluidStack> fluids, List<ChemicalStack> gases) {
        public static Slot items(List<ItemStack> values) {
            return new Slot(values.stream().filter(s -> !s.isEmpty()).limit(MAX_ALTERNATIVES).map(ItemStack::copy).toList(), List.of(), List.of());
        }
        public static Slot fluids(List<FluidStack> values) {
            return new Slot(List.of(), values.stream().filter(s -> !s.isEmpty()).limit(MAX_ALTERNATIVES).map(FluidStack::copy).toList(), List.of());
        }
        public static Slot gases(List<ChemicalStack> values) {
            return new Slot(List.of(), List.of(), values.stream().filter(s -> !s.isEmpty()).limit(MAX_ALTERNATIVES).map(ChemicalStack::copy).toList());
        }
        boolean empty() { return items.isEmpty() && fluids.isEmpty() && gases.isEmpty(); }
        void write(RegistryFriendlyByteBuf buf) {
            if (!items.isEmpty()) {
                buf.writeByte(0); buf.writeVarInt(items.size());
                items.forEach(s -> ItemStack.STREAM_CODEC.encode(buf, s));
            } else if (!fluids.isEmpty()) {
                buf.writeByte(1); buf.writeVarInt(fluids.size());
                fluids.forEach(s -> FluidStack.STREAM_CODEC.encode(buf, s));
            } else {
                buf.writeByte(2); buf.writeVarInt(gases.size());
                gases.forEach(s -> ChemicalStack.STREAM_CODEC.encode(buf, s));
            }
        }
        static Slot read(RegistryFriendlyByteBuf buf) {
            int kind = buf.readUnsignedByte(), count = bounded(buf.readVarInt(), MAX_ALTERNATIVES);
            if (kind == 0) {
                List<ItemStack> list = new ArrayList<>();
                for (int i = 0; i < count; i++) list.add(ItemStack.STREAM_CODEC.decode(buf));
                return items(list);
            }
            if (kind == 1) {
                List<FluidStack> list = new ArrayList<>();
                for (int i = 0; i < count; i++) list.add(FluidStack.STREAM_CODEC.decode(buf));
                return fluids(list);
            }
            if (kind == 2) {
                List<ChemicalStack> list = new ArrayList<>();
                for (int i = 0; i < count; i++) list.add(ChemicalStack.STREAM_CODEC.decode(buf));
                return gases(list);
            }
            throw new IllegalArgumentException("Unknown manual slot type");
        }
    }
    public record Layout(List<Slot> inputs, List<Slot> outputs) {
        public Layout {
            inputs = inputs.stream().filter(s -> !s.empty()).limit(3).toList();
            outputs = outputs.stream().filter(s -> !s.empty()).limit(2).toList();
        }
        void write(RegistryFriendlyByteBuf buf) { writeSlots(buf, inputs); writeSlots(buf, outputs); }
        static Layout read(RegistryFriendlyByteBuf buf) { return new Layout(readSlots(buf, 3), readSlots(buf, 2)); }
    }
    private static void writeSlots(RegistryFriendlyByteBuf buf, List<Slot> slots) {
        buf.writeVarInt(slots.size()); slots.forEach(s -> s.write(buf));
    }
    private static List<Slot> readSlots(RegistryFriendlyByteBuf buf, int max) {
        int count = bounded(buf.readVarInt(), max);
        List<Slot> slots = new ArrayList<>();
        for (int i = 0; i < count; i++) slots.add(Slot.read(buf));
        return slots;
    }
    private static int bounded(int value, int max) {
        if (value < 0 || value > max) throw new IllegalArgumentException("Invalid manual data size");
        return value;
    }
    public record Snapshot(Map<String, List<Layout>> recipes) {
        public void encode(RegistryFriendlyByteBuf buf) {
            buf.writeVarInt(recipes.size());
            recipes.forEach((key, layouts) -> {
                buf.writeUtf(key, 256); buf.writeVarInt(layouts.size());
                layouts.forEach(l -> l.write(buf));
            });
        }
        public static Snapshot decode(RegistryFriendlyByteBuf buf) {
            int count = bounded(buf.readVarInt(), MAX_KEYS);
            Map<String, List<Layout>> recipes = new LinkedHashMap<>();
            for (int i = 0; i < count; i++) {
                String key = buf.readUtf(256);
                int size = bounded(buf.readVarInt(), MAX_LAYOUTS);
                List<Layout> layouts = new ArrayList<>();
                for (int j = 0; j < size; j++) layouts.add(Layout.read(buf));
                recipes.put(key, List.copyOf(layouts));
            }
            return new Snapshot(Map.copyOf(recipes));
        }
    }
}
