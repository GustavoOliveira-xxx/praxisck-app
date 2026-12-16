import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String nome = sc.nextLine();
        int espaco = nome.indexOf(" ");                 // posição do espaço
        char primeira = Character.toUpperCase(nome.charAt(0));
        char segunda = Character.toUpperCase(nome.charAt(espaco + 1)); // logo depois do espaço
        System.out.println("Iniciais: " + primeira + "." + segunda + ".");
    }
}
