package com.lucas.atomicadditions.compat.patchouli;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import mekanism.api.chemical.gas.GasStack;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.fluids.FluidStack;

/** A display snapshot. All amounts and stacks come from the server's recipes. */
public final class ManualRecipeData {
    private ManualRecipeData() {}

    static final int MAX_KEYS = 256;
    static final int MAX_LAYOUTS = 128;
    static final int MAX_ALTERNATIVES = 64;

    public record Slot(List<ItemStack> items, List<FluidStack> fluids, List<GasStack> gases) {
        public static Slot items(List<ItemStack> values) {
            return new Slot(values.stream().filter(s -> !s.isEmpty()).limit(MAX_ALTERNATIVES).map(ItemStack::copy).toList(), List.of(), List.of());
        }
        public static Slot fluids(List<FluidStack> values) {
            return new Slot(List.of(), values.stream().filter(s -> !s.isEmpty()).limit(MAX_ALTERNATIVES).map(FluidStack::copy).toList(), List.of());
        }
        public static Slot gases(List<GasStack> values) {
            return new Slot(List.of(), List.of(), values.stream().filter(s -> !s.isEmpty()).limit(MAX_ALTERNATIVES).map(GasStack::copy).toList());
        }
        public boolean empty() { return items.isEmpty() && fluids.isEmpty() && gases.isEmpty(); }
        private void write(FriendlyByteBuf buf) {
            if (!items.isEmpty()) {
                buf.writeByte(0);
                buf.writeVarInt(items.size());
                items.forEach(buf::writeItem);
            } else if (!fluids.isEmpty()) {
                buf.writeByte(1);
                buf.writeVarInt(fluids.size());
                fluids.forEach(s -> s.writeToPacket(buf));
            } else {
                buf.writeByte(2);
                buf.writeVarInt(gases.size());
                gases.forEach(s -> s.writeToPacket(buf));
            }
        }
        private static Slot read(FriendlyByteBuf buf) {
            int kind = buf.readUnsignedByte();
            int count = bounded(buf.readVarInt(), MAX_ALTERNATIVES);
            if (kind == 0) {
                List<ItemStack> values = new ArrayList<>();
                for (int i = 0; i < count; i++) values.add(buf.readItem());
                return items(values);
            }
            if (kind == 1) {
                List<FluidStack> values = new ArrayList<>();
                for (int i = 0; i < count; i++) values.add(FluidStack.readFromPacket(buf));
                return fluids(values);
            }
            if (kind == 2) {
                List<GasStack> values = new ArrayList<>();
                for (int i = 0; i < count; i++) values.add(GasStack.readFromPacket(buf));
                return gases(values);
            }
            throw new IllegalArgumentException("Unknown manual slot type");
        }
    }

    public record Layout(List<Slot> inputs, List<Slot> outputs) {
        public Layout {
            inputs = inputs.stream().filter(s -> !s.empty()).limit(3).toList();
            outputs = outputs.stream().filter(s -> !s.empty()).limit(2).toList();
        }
        private void write(FriendlyByteBuf buf) {
            writeSlots(buf, inputs);
            writeSlots(buf, outputs);
        }
        private static Layout read(FriendlyByteBuf buf) {
            return new Layout(readSlots(buf, 3), readSlots(buf, 2));
        }
    }

    private static void writeSlots(FriendlyByteBuf buf, List<Slot> slots) {
        buf.writeVarInt(slots.size());
        slots.forEach(s -> s.write(buf));
    }
    private static List<Slot> readSlots(FriendlyByteBuf buf, int max) {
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
        public void encode(FriendlyByteBuf buf) {
            buf.writeVarInt(recipes.size());
            recipes.forEach((key, layouts) -> {
                buf.writeUtf(key, 256);
                buf.writeVarInt(layouts.size());
                layouts.forEach(l -> l.write(buf));
            });
        }
        public static Snapshot decode(FriendlyByteBuf buf) {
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
