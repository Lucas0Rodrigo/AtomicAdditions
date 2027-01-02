package com.lucas.atomicadditions.compat.patchouli;

import java.util.List;
import java.util.ArrayList;
import java.util.function.UnaryOperator;

import com.lucas.atomicadditions.compat.patchouli.ManualRecipeData.Layout;
import com.lucas.atomicadditions.compat.patchouli.ManualRecipeData.Slot;
import mekanism.api.chemical.ChemicalStack;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.neoforged.neoforge.client.extensions.common.IClientFluidTypeExtensions;
import net.neoforged.neoforge.fluids.FluidStack;
import net.neoforged.fml.ModList;
import com.lucas.atomicadditions.integrations.jei.ManualJeiRenderer;
import vazkii.patchouli.api.ICustomComponent;
import vazkii.patchouli.api.IComponentRenderContext;
import vazkii.patchouli.api.IVariable;

/** Patchouli instantiates this class from the machine_recipe template on the client. */
public final class MachineRecipeComponent implements ICustomComponent {
    public String recipe = "";
    public String title = "";
    public String caption = "";
    public String missing = "";
    private transient int x;
    private transient int y;

    @Override
    public void onVariablesAvailable(UnaryOperator<IVariable> resolve, net.minecraft.core.HolderLookup.Provider registries) {
        recipe = resolve.apply(IVariable.wrap(recipe)).asString();
        title = resolve.apply(IVariable.wrap(title)).asString();
        caption = resolve.apply(IVariable.wrap(caption)).asString();
        missing = resolve.apply(IVariable.wrap(missing)).asString();
    }

    @Override
    public void build(int x, int y, int rotation) {
        this.x = x;
        this.y = y;
    }

    @Override
    public void render(GuiGraphics graphics, IComponentRenderContext context, float partialTicks, int mouseX, int mouseY) {
        Font font = Minecraft.getInstance().font;
        int ink = 0xFF000000 | context.getTextColor();
        centeredScaled(graphics, font, caption.isEmpty() ? title : caption, x + 50, y + 6, ink);
        graphics.fill(x + 4, y + 20, x + 96, y + 21, 0x8877634F);
        List<Layout> layouts = ManualRecipeNetwork.layouts(recipe);
        if (layouts.isEmpty()) {
            centered(graphics, font, missing, x + 50, y + 48, ink);
            return;
        }
        int ticks = Math.max(0, context.getTicksInBook());
        Layout layout = layouts.get((ticks / 60) % layouts.size());
        if (ModList.get().isLoaded("jei") && ManualJeiRenderer.draw(recipe, layout, graphics, x, y, mouseX, mouseY)) {
            drawIngredients(graphics, font, layout, ticks / 20, ink);
            return;
        }
        drawRow(graphics, context, layout.inputs(), y + 35, ticks / 20, mouseX, mouseY);
        graphics.fill(x + 48, y + 64, x + 52, y + 71, 0xFF79634C);
        graphics.fill(x + 44, y + 70, x + 56, y + 72, 0xFF79634C);
        graphics.fill(x + 47, y + 72, x + 53, y + 74, 0xFF79634C);
        graphics.fill(x + 49, y + 74, x + 51, y + 76, 0xFF79634C);
        drawRow(graphics, context, layout.outputs(), y + 83, ticks / 20, mouseX, mouseY);
        int lineY = y + 116;
        for (var line : font.split(Component.literal(caption), 100)) {
            graphics.drawString(font, line, x, lineY, ink, false);
            lineY += 9;
        }
    }

    private void drawIngredients(GuiGraphics graphics, Font font, Layout layout, int tick, int ink) {
        List<String> labels = new ArrayList<>();
        for (Slot slot : layout.inputs()) labels.add("+ " + slotLabel(slot, tick));
        for (Slot slot : layout.outputs()) labels.add("= " + slotLabel(slot, tick));
        var lines = new ArrayList<net.minecraft.util.FormattedCharSequence>();
        for (String label : labels) lines.addAll(font.split(Component.literal(label), 130));
        float scale = Math.min(0.75F, 66F / Math.max(1, lines.size() * 9));
        graphics.pose().pushPose();
        try {
            graphics.pose().translate(x + 2, y + 83, 0);
            graphics.pose().scale(scale, scale, 1);
            int lineY = 0;
            for (var line : lines) {
                graphics.drawString(font, line, 0, lineY, ink, false);
                lineY += 9;
            }
        } finally {
            graphics.pose().popPose();
        }
    }

    private static String slotLabel(Slot slot, int tick) {
        if (!slot.items().isEmpty()) {
            ItemStack stack = slot.items().get(tick % slot.items().size());
            return stack.getCount() + " × " + stack.getHoverName().getString();
        }
        if (!slot.fluids().isEmpty()) {
            FluidStack stack = slot.fluids().get(tick % slot.fluids().size());
            return stack.getAmount() + " mB " + stack.getDisplayName().getString();
        }
        if (!slot.gases().isEmpty()) {
            ChemicalStack stack = slot.gases().get(tick % slot.gases().size());
            return stack.getAmount() + " mB " + stack.getTextComponent().getString();
        }
        return "";
    }

    private static void centeredScaled(GuiGraphics g, Font font, String text, int center, int y, int color) {
        float scale = Math.min(1F, 98F / Math.max(1, font.width(text)));
        g.pose().pushPose();
        try {
            g.pose().translate(center, y, 0);
            g.pose().scale(scale, scale, 1);
            g.drawString(font, text, -font.width(text) / 2, 0, color, false);
        } finally {
            g.pose().popPose();
        }
    }

    private void drawRow(GuiGraphics g, IComponentRenderContext context, List<Slot> slots,
                         int top, int tick, int mouseX, int mouseY) {
        int count = slots.size();
        for (int i = 0; i < count; i++) {
            int center = x + (count == 1 ? 50 : count == 2 ? 33 + i * 34 : 16 + i * 34);
            Slot slot = slots.get(i);
            int left = center - 8;
            g.fill(left - 2, top - 2, left + 18, top + 18, 0xFF9D8A71);
            g.fill(left - 1, top - 1, left + 17, top + 17, 0xFFDFD3BA);
            if (!slot.items().isEmpty()) {
                ItemStack stack = slot.items().get(tick % slot.items().size());
                context.renderItemStack(g, left, top, mouseX, mouseY, stack);
            } else if (!slot.fluids().isEmpty()) {
                FluidStack stack = slot.fluids().get(tick % slot.fluids().size());
                int tint = IClientFluidTypeExtensions.of(stack.getFluid()).getTintColor(stack);
                drawVial(g, left, top, tint);
                drawAmount(g, center, top + 19, stack.getAmount(), context.getTextColor());
                if (context.isAreaHovered(mouseX, mouseY, left, top, 16, 16)) {
                    context.setHoverTooltipComponents(List.of(stack.getDisplayName(), Component.literal(stack.getAmount() + " mB")));
                }
            } else if (!slot.gases().isEmpty()) {
                ChemicalStack stack = slot.gases().get(tick % slot.gases().size());
                drawVial(g, left, top, stack.getChemicalTint());
                drawAmount(g, center, top + 19, stack.getAmount(), context.getTextColor());
                if (context.isAreaHovered(mouseX, mouseY, left, top, 16, 16)) {
                    context.setHoverTooltipComponents(List.of(stack.getTextComponent(), Component.literal(stack.getAmount() + " mB")));
                }
            }
        }
    }

    private static void drawVial(GuiGraphics g, int x, int y, int tint) {
        int color = 0xFF000000 | (tint & 0xFFFFFF);
        g.fill(x + 5, y, x + 11, y + 3, 0xFF6B6157);
        g.fill(x + 4, y + 3, x + 12, y + 5, 0xFF76695D);
        g.fill(x + 2, y + 5, x + 14, y + 16, 0xFF655A52);
        g.fill(x + 3, y + 6, x + 13, y + 15, 0xFFB9B5AE);
        g.fill(x + 4, y + 8, x + 12, y + 14, color);
        g.fill(x + 4, y + 7, x + 5, y + 12, 0xFFEEE8DA);
    }

    private static void drawAmount(GuiGraphics g, int center, int y, long amount, int color) {
        String label = amount >= 1000 && amount % 1000 == 0 ? (amount / 1000) + "k mB" : amount + " mB";
        Font font = Minecraft.getInstance().font;
        float scale = Math.min(1F, 32F / Math.max(1, font.width(label)));
        g.pose().pushPose();
        try {
            g.pose().translate(center, y, 0);
            g.pose().scale(scale, scale, 1);
            g.drawString(font, label, -font.width(label) / 2, 0, 0xFF000000 | color, false);
        } finally {
            g.pose().popPose();
        }
    }

    private static void centered(GuiGraphics g, Font font, String text, int center, int y, int color) {
        g.drawString(font, text, center - font.width(text) / 2, y, color, false);
    }
}
