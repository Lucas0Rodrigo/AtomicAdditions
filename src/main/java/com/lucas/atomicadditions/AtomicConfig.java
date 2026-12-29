package com.lucas.atomicadditions;

import net.minecraftforge.common.ForgeConfigSpec;

public final class AtomicConfig {

    /** Redução máxima possível (em %), mesmo que alguém edite o arquivo. */
    public static final int MAX_NIOBIUM_REDUCTION_PERCENT = 75;

    public static final int DEFAULT_NIOBIUM_REDUCTION_PERCENT = 25;

    public static final ForgeConfigSpec SPEC;

    public static final ForgeConfigSpec.IntValue
            NIOBIUM_COIL_ENERGY_REDUCTION;

    public static final ForgeConfigSpec.BooleanValue HEAT_EFFECT;

    static {
        ForgeConfigSpec.Builder builder =
                new ForgeConfigSpec.Builder();

        builder.comment(
                "Atomic Additions - bobinas do AMR"
        ).push("coils");

        NIOBIUM_COIL_ENERGY_REDUCTION =
                builder.comment(
                        "Redução máxima (em %) da energia gasta por receita no AMR,",
                        "quando TODAS as bobinas da estrutura são de Nióbio e estão",
                        "recebendo energia. O bônus é proporcional: bobinas de Nióbio",
                        "sem energia entrando na Porta não contam.",
                        "Valores de 0 a " + MAX_NIOBIUM_REDUCTION_PERCENT
                                + " (o limite impede que o AMR fique de graça)."
                ).defineInRange(
                        "niobiumCoilEnergyReduction",
                        DEFAULT_NIOBIUM_REDUCTION_PERCENT,
                        0,
                        MAX_NIOBIUM_REDUCTION_PERCENT
                );

        HEAT_EFFECT =
                builder.comment(
                        "Mostra o brilho de calor nas bobinas (do Mekanism e de Nióbio)",
                        "enquanto o AMR está executando uma receita.",
                        "É só visual. Desligue se preferir sem o efeito."
                ).define(
                        "heatEffect",
                        true
                );

        builder.pop();

        SPEC = builder.build();
    }

    private AtomicConfig() {
    }

    /** Brilho de calor ligado? (padrão: sim) */
    public static boolean heatEffectEnabled() {
        try {
            return HEAT_EFFECT.get();
        } catch (IllegalStateException exception) {
            return true;
        }
    }

    /** Fração de redução (0.0 a 0.75), sempre limitada pelo teto. */
    public static double niobiumReduction() {
        int percent;

        try {
            percent = NIOBIUM_COIL_ENERGY_REDUCTION.get();
        } catch (IllegalStateException exception) {
            percent = DEFAULT_NIOBIUM_REDUCTION_PERCENT;
        }

        percent = Math.max(
                0,
                Math.min(percent, MAX_NIOBIUM_REDUCTION_PERCENT)
        );

        return percent / 100.0D;
    }
}
